pragma solidity ^08.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract FheMultiSig is ZamaEthereumConfig {
    
    struct Signature {
        address signer; 
        euint32 encryptedSignature; 
        uint256 timestamp; 
    }
    
    struct Transaction {
        string txId; 
        uint256 value; 
        address to; 
        bytes data; 
        uint256 nonce; 
        uint256 threshold; 
        uint256 timestamp; 
        bool executed; 
    }
    
    mapping(string => Transaction) public transactions;
    mapping(string => Signature[]) public signatures;
    mapping(string => mapping(address => bool)) public hasSigned;
    
    address[] public signers;
    mapping(address => bool) public isSigner;
    
    event TransactionCreated(string indexed txId, address indexed creator);
    event Signed(string indexed txId, address indexed signer);
    event TransactionExecuted(string indexed txId);
    
    modifier onlySigner() {
        require(isSigner[msg.sender], "Not a signer");
        _;
    }
    
    constructor(address[] memory _signers) ZamaEthereumConfig() {
        for (uint i = 0; i < _signers.length; i++) {
            address signer = _signers[i];
            require(!isSigner[signer], "Signer already exists");
            signers.push(signer);
            isSigner[signer] = true;
        }
    }
    
    function createTransaction(
        string calldata txId,
        uint256 value,
        address to,
        bytes calldata data,
        uint256 threshold
    ) external onlySigner {
        require(threshold > 0 && threshold <= signers.length, "Invalid threshold");
        require(bytes(transactions[txId].txId).length == 0, "Transaction already exists");
        
        transactions[txId] = Transaction({
            txId: txId,
            value: value,
            to: to,
            data: data,
            nonce: 0,
            threshold: threshold,
            timestamp: block.timestamp,
            executed: false
        });
        
        emit TransactionCreated(txId, msg.sender);
    }
    
    function signTransaction(
        string calldata txId,
        externalEuint32 encryptedSignature,
        bytes calldata inputProof
    ) external onlySigner {
        require(bytes(transactions[txId].txId).length > 0, "Transaction does not exist");
        require(!hasSigned[txId][msg.sender], "Already signed");
        require(!transactions[txId].executed, "Transaction already executed");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedSignature, inputProof)), "Invalid encrypted signature");
        
        signatures[txId].push(Signature({
            signer: msg.sender,
            encryptedSignature: FHE.fromExternal(encryptedSignature, inputProof),
            timestamp: block.timestamp
        }));
        
        hasSigned[txId][msg.sender] = true;
        
        FHE.allowThis(signatures[txId][signatures[txId].length - 1].encryptedSignature);
        FHE.makePubliclyDecryptable(signatures[txId][signatures[txId].length - 1].encryptedSignature);
        
        emit Signed(txId, msg.sender);
    }
    
    function executeTransaction(string calldata txId) external {
        require(bytes(transactions[txId].txId).length > 0, "Transaction does not exist");
        require(!transactions[txId].executed, "Transaction already executed");
        
        Transaction storage tx = transactions[txId];
        require(signatures[txId].length >= tx.threshold, "Not enough signatures");
        
        bytes memory data = tx.data;
        bool success;
        
        (success, ) = tx.to.call{value: tx.value}(data);
        require(success, "Transaction failed");
        
        tx.executed = true;
        
        emit TransactionExecuted(txId);
    }
    
    function getSignatures(string calldata txId) external view returns (Signature[] memory) {
        require(bytes(transactions[txId].txId).length > 0, "Transaction does not exist");
        return signatures[txId];
    }
    
    function getTransaction(string calldata txId) external view returns (
        string memory txId_,
        uint256 value,
        address to,
        bytes memory data,
        uint256 nonce,
        uint256 threshold,
        uint256 timestamp,
        bool executed
    ) {
        require(bytes(transactions[txId].txId).length > 0, "Transaction does not exist");
        Transaction storage tx = transactions[txId];
        
        return (
            tx.txId,
            tx.value,
            tx.to,
            tx.data,
            tx.nonce,
            tx.threshold,
            tx.timestamp,
            tx.executed
        );
    }
    
    function getSigners() external view returns (address[] memory) {
        return signers;
    }
    
    function isSigner(address signer) external view returns (bool) {
        return isSigner[signer];
    }
    
    function hasSignedTransaction(string calldata txId, address signer) external view returns (bool) {
        return hasSigned[txId][signer];
    }
}