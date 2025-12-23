import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-src';

interface MultiSigWallet {
  id: string;
  name: string;
  encryptedThreshold: string;
  signerCount: number;
  transactionCount: number;
  timestamp: number;
  creator: string;
  isVerified?: boolean;
  decryptedValue?: number;
  publicValue1: number;
  publicValue2: number;
  description: string;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [wallets, setWallets] = useState<MultiSigWallet[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingWallet, setCreatingWallet] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending", 
    message: "" 
  });
  const [newWalletData, setNewWalletData] = useState({ name: "", threshold: "", signers: "", description: "" });
  const [selectedWallet, setSelectedWallet] = useState<MultiSigWallet | null>(null);
  const [decryptedData, setDecryptedData] = useState<number | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [operationHistory, setOperationHistory] = useState<string[]>([]);
  const [systemNotifications, setSystemNotifications] = useState<string[]>([
    "FHE system initialized",
    "Threshold encryption enabled",
    "Multi-sig protocol active"
  ]);

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting } = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) return;
      if (isInitialized || fhevmInitializing) return;
      
      try {
        setFhevmInitializing(true);
        await initialize();
        addToHistory("FHEVM initialized successfully");
      } catch (error) {
        console.error('Failed to initialize FHEVM:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const addToHistory = (action: string) => {
    setOperationHistory(prev => [`${new Date().toLocaleTimeString()}: ${action}`, ...prev.slice(0, 9)]);
  };

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setWallets([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const walletsList: MultiSigWallet[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          walletsList.push({
            id: businessId,
            name: businessData.name,
            encryptedThreshold: businessId,
            signerCount: Number(businessData.publicValue1) || 0,
            transactionCount: Number(businessData.publicValue2) || 0,
            timestamp: Number(businessData.timestamp),
            creator: businessData.creator,
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            description: businessData.description
          });
        } catch (e) {
          console.error('Error loading wallet data:', e);
        }
      }
      
      setWallets(walletsList);
      addToHistory("Wallet data loaded from chain");
    } catch (e) {
      console.error('Failed to load data from blockchain:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data from blockchain" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setWallets([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create wallet" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM initialization in progress" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowCreateModal(true);
  };

  const createWallet = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingWallet(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating multi-sig wallet with FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract");
      
      const thresholdValue = parseInt(newWalletData.threshold) || 1;
      const businessId = `wallet-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, thresholdValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newWalletData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        parseInt(newWalletData.signers) || 0,
        0,
        newWalletData.description
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for transaction..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Wallet created!" });
      addToHistory(`Created wallet: ${newWalletData.name}`);
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      setShowCreateModal(false);
      setNewWalletData({ name: "", threshold: "", signers: "", description: "" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Creation failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingWallet(false); 
    }
  };

  const handleDecryptClick = async (walletId: string) => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(walletId);
  };

  const decryptData = async (walletId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const walletData = await contractRead.getBusinessData(walletId);
      if (walletData.isVerified) {
        const storedValue = Number(walletData.decryptedValue) || 0;
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Data already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        addToHistory(`Viewed verified threshold: ${storedValue}`);
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(walletId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(walletId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying decryption..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadData();
      addToHistory(`Decrypted threshold: ${clearValue}`);
      
      setTransactionStatus({ visible: true, status: "success", message: "Decryption verified!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Data already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        await loadData();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed: " + (e.message || "Unknown error") 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const renderStats = () => {
    const totalWallets = wallets.length;
    const verifiedWallets = wallets.filter(w => w.isVerified).length;
    const totalSigners = wallets.reduce((sum, w) => sum + w.signerCount, 0);
    const avgThreshold = wallets.length > 0 
      ? wallets.reduce((sum, w) => sum + (w.decryptedValue || w.publicValue1 || 1), 0) / wallets.length 
      : 0;
    
    return (
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">🔐</div>
          <div className="stat-info">
            <div className="stat-value">{totalWallets}</div>
            <div className="stat-label">Total Wallets</div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="stat-icon">✅</div>
          <div className="stat-info">
            <div className="stat-value">{verifiedWallets}</div>
            <div className="stat-label">Verified</div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="stat-icon">👥</div>
          <div className="stat-info">
            <div className="stat-value">{totalSigners}</div>
            <div className="stat-label">Total Signers</div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="stat-icon">⚡</div>
          <div className="stat-info">
            <div className="stat-value">{avgThreshold.toFixed(1)}</div>
            <div className="stat-label">Avg Threshold</div>
          </div>
        </div>
      </div>
    );
  };

  const renderChart = () => {
    const data = wallets.map(w => w.signerCount).slice(0, 5);
    const max = Math.max(...data, 1);
    
    return (
      <div className="chart-container">
        <h3>Signer Distribution</h3>
        <div className="chart-bars">
          {data.map((value, index) => (
            <div key={index} className="chart-bar">
              <div 
                className="bar-fill" 
                style={{ height: `${(value / max) * 100}%` }}
              >
                <span className="bar-value">{value}</span>
              </div>
              <div className="bar-label">W{index + 1}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderFAQ = () => {
    const faqs = [
      { q: "What is FHE?", a: "Fully Homomorphic Encryption allows computations on encrypted data" },
      { q: "How are signatures hidden?", a: "Signer identities and status are encrypted using FHE" },
      { q: "What data is encrypted?", a: "Threshold values are encrypted integers" },
      { q: "How to verify data?", a: "Decrypt locally and verify on-chain with proofs" }
    ];
    
    return (
      <div className="faq-section">
        <h3>Frequently Asked Questions</h3>
        <div className="faq-list">
          {faqs.map((faq, index) => (
            <div key={index} className="faq-item">
              <div className="faq-question">{faq.q}</div>
              <div className="faq-answer">{faq.a}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="gear-spinner"></div>
      <p>Initializing FHE Multi-Sig</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo-section">
          <div className="gear-icon">⚙️</div>
          <h1>FHE Multi-Sig Vault</h1>
        </div>
        
        <div className="header-controls">
          <div className="notifications">
            <button className="notification-btn">
              <span className="notification-icon">🔔</span>
              <span className="notification-count">{systemNotifications.length}</span>
            </button>
          </div>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      <div className="main-layout">
        <aside className="sidebar">
          <div className="sidebar-section">
            <h3>FHE Process</h3>
            <div className="process-steps">
              <div className="process-step">
                <div className="step-number">1</div>
                <div className="step-desc">Encrypt Threshold</div>
              </div>
              <div className="process-step">
                <div className="step-number">2</div>
                <div className="step-desc">Store Encrypted</div>
              </div>
              <div className="process-step">
                <div className="step-number">3</div>
                <div className="step-desc">Compute Encrypted</div>
              </div>
              <div className="process-step">
                <div className="step-number">4</div>
                <div className="step-desc">Verify on Chain</div>
              </div>
            </div>
          </div>
          
          {renderFAQ()}
          
          <div className="history-section">
            <h3>Operation History</h3>
            <div className="history-list">
              {operationHistory.map((item, index) => (
                <div key={index} className="history-item">{item}</div>
              ))}
            </div>
          </div>
        </aside>
        
        <main className="main-content">
          <div className="dashboard-section">
            <div className="dashboard-header">
              <h2>Confidential Multi-Sig Dashboard</h2>
              <button 
                onClick={loadData} 
                className="refresh-btn"
                disabled={isRefreshing}
              >
                {isRefreshing ? "↻ Refreshing..." : "↻ Refresh"}
              </button>
            </div>
            
            {renderStats()}
            
            <div className="main-panel">
              <div className="panel-header">
                <h3>Multi-Sig Wallets</h3>
                <button 
                  onClick={handleCreateClick} 
                  className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                >
                  + New Wallet
                </button>
              </div>
              
              {wallets.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">🔐</div>
                  <p>No multi-sig wallets found</p>
                  <button 
                    className="create-btn primary"
                    onClick={handleCreateClick}
                  >
                    Create First Wallet
                  </button>
                </div>
              ) : (
                <div className="wallets-grid">
                  {wallets.map((wallet, index) => (
                    <div 
                      className={`wallet-card ${selectedWallet?.id === wallet.id ? "selected" : ""}`} 
                      key={index}
                      onClick={() => setSelectedWallet(wallet)}
                    >
                      <div className="card-header">
                        <div className="wallet-name">{wallet.name}</div>
                        <div className={`status-badge ${wallet.isVerified ? "verified" : "encrypted"}`}>
                          {wallet.isVerified ? "✅ Verified" : "🔐 Encrypted"}
                        </div>
                      </div>
                      
                      <div className="card-body">
                        <div className="wallet-info">
                          <div className="info-row">
                            <span>Signers:</span>
                            <strong>{wallet.signerCount}</strong>
                          </div>
                          <div className="info-row">
                            <span>Transactions:</span>
                            <strong>{wallet.transactionCount}</strong>
                          </div>
                          <div className="info-row">
                            <span>Threshold:</span>
                            <strong>
                              {wallet.isVerified ? 
                                `${wallet.decryptedValue} ✅` : 
                                "🔐 Encrypted"
                              }
                            </strong>
                          </div>
                        </div>
                        
                        <div className="card-actions">
                          {!wallet.isVerified && isConnected && isInitialized && (
                            <button 
                              className="decrypt-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDecryptClick(wallet.id);
                              }}
                              disabled={isDecrypting}
                            >
                              🔓 Decrypt
                            </button>
                          )}
                          <button 
                            className="view-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedWallet(wallet);
                            }}
                          >
                            👁 View
                          </button>
                        </div>
                      </div>
                      
                      <div className="card-footer">
                        <span>Created: {new Date(wallet.timestamp * 1000).toLocaleDateString()}</span>
                        <span>By: {wallet.creator.substring(0, 6)}...{wallet.creator.substring(38)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            {renderChart()}
          </div>
        </main>
      </div>
      
      {showCreateModal && (
        <CreateWalletModal 
          onSubmit={createWallet} 
          onClose={() => setShowCreateModal(false)} 
          creating={creatingWallet} 
          walletData={newWalletData} 
          setWalletData={setNewWalletData}
          isEncrypting={isEncrypting}
        />
      )}
      
      {selectedWallet && (
        <WalletDetailModal 
          wallet={selectedWallet} 
          onClose={() => { 
            setSelectedWallet(null); 
            setDecryptedData(null); 
          }} 
          decryptedData={decryptedData} 
          isDecrypting={isDecrypting || fheIsDecrypting} 
          decryptData={() => handleDecryptClick(selectedWallet.id)}
          isConnected={isConnected}
          isFhevmInitialized={isInitialized && !fhevmInitializing}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-toast">
          <div className={`toast-content ${transactionStatus.status}`}>
            <div className="toast-icon">
              {transactionStatus.status === "pending" && "⏳"}
              {transactionStatus.status === "success" && "✅"}
              {transactionStatus.status === "error" && "❌"}
            </div>
            <div className="toast-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

const CreateWalletModal: React.FC<{
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  walletData: any;
  setWalletData: (data: any) => void;
  isEncrypting: boolean;
}> = ({ onSubmit, onClose, creating, walletData, setWalletData, isEncrypting }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'threshold' || name === 'signers') {
      const intValue = value.replace(/[^\d]/g, '');
      setWalletData({ ...walletData, [name]: intValue });
    } else {
      setWalletData({ ...walletData, [name]: value });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="create-modal">
        <div className="modal-header">
          <h2>Create Multi-Sig Wallet</h2>
          <button onClick={onClose} className="close-btn">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice">
            <strong>FHE Encryption Active</strong>
            <p>Threshold will be encrypted with FHE before storage</p>
          </div>
          
          <div className="form-group">
            <label>Wallet Name *</label>
            <input 
              type="text" 
              name="name" 
              value={walletData.name} 
              onChange={handleChange} 
              placeholder="Enter wallet name..." 
              className="form-input"
            />
          </div>
          
          <div className="form-row">
            <div className="form-group">
              <label>Threshold (Encrypted) *</label>
              <input 
                type="number" 
                name="threshold" 
                value={walletData.threshold} 
                onChange={handleChange} 
                placeholder="Required signatures..." 
                className="form-input"
                min="1"
              />
              <div className="input-hint">FHE Encrypted Integer</div>
            </div>
            
            <div className="form-group">
              <label>Signer Count *</label>
              <input 
                type="number" 
                name="signers" 
                value={walletData.signers} 
                onChange={handleChange} 
                placeholder="Number of signers..." 
                className="form-input"
                min="1"
              />
              <div className="input-hint">Public Data</div>
            </div>
          </div>
          
          <div className="form-group">
            <label>Description</label>
            <textarea 
              name="description" 
              value={walletData.description} 
              onChange={handleChange} 
              placeholder="Enter description..." 
              className="form-textarea"
              rows={3}
            />
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="btn secondary">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || isEncrypting || !walletData.name || !walletData.threshold || !walletData.signers} 
            className="btn primary"
          >
            {creating || isEncrypting ? "Encrypting..." : "Create Wallet"}
          </button>
        </div>
      </div>
    </div>
  );
};

const WalletDetailModal: React.FC<{
  wallet: MultiSigWallet;
  onClose: () => void;
  decryptedData: number | null;
  isDecrypting: boolean;
  decryptData: () => Promise<number | null>;
  isConnected: boolean;
  isFhevmInitialized: boolean;
}> = ({ wallet, onClose, decryptedData, isDecrypting, decryptData, isConnected, isFhevmInitialized }) => {
  const [localDecrypted, setLocalDecrypted] = useState<number | null>(null);

  const handleDecrypt = async () => {
    if (!isConnected || !isFhevmInitialized) return;
    
    const result = await decryptData();
    if (result !== null) {
      setLocalDecrypted(result);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="detail-modal">
        <div className="modal-header">
          <h2>{wallet.name}</h2>
          <button onClick={onClose} className="close-btn">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="wallet-info-grid">
            <div className="info-item">
              <span>Creator:</span>
              <strong>{wallet.creator.substring(0, 8)}...{wallet.creator.substring(36)}</strong>
            </div>
            <div className="info-item">
              <span>Created:</span>
              <strong>{new Date(wallet.timestamp * 1000).toLocaleString()}</strong>
            </div>
            <div className="info-item">
              <span>Signers:</span>
              <strong>{wallet.signerCount}</strong>
            </div>
            <div className="info-item">
              <span>Transactions:</span>
              <strong>{wallet.transactionCount}</strong>
            </div>
          </div>
          
          <div className="data-section">
            <h3>Encrypted Data</h3>
            
            <div className="data-row encrypted">
              <div className="data-label">Threshold Value:</div>
              <div className="data-value">
                {wallet.isVerified ? 
                  `${wallet.decryptedValue} (On-chain Verified)` : 
                  localDecrypted !== null ? 
                  `${localDecrypted} (Locally Decrypted)` : 
                  "🔐 FHE Encrypted"
                }
              </div>
              {!isConnected ? (
                <button className="btn secondary disabled">
                  Connect to Decrypt
                </button>
              ) : !isFhevmInitialized ? (
                <button className="btn secondary disabled">
                  Initializing...
                </button>
              ) : (
                <button 
                  className={`btn ${wallet.isVerified || localDecrypted !== null ? 'success' : 'primary'}`}
                  onClick={handleDecrypt} 
                  disabled={isDecrypting}
                >
                  {isDecrypting ? "Decrypting..." : 
                   wallet.isVerified ? "Verified" : 
                   localDecrypted !== null ? "Re-decrypt" : 
                   "Decrypt Threshold"}
                </button>
              )}
            </div>
            
            <div className="fhe-info-box">
              <div className="info-icon">ℹ️</div>
              <div>
                <strong>FHE Decryption Process</strong>
                <p>Threshold is encrypted on-chain. Click decrypt to perform local FHE decryption and submit verification proof.</p>
              </div>
            </div>
          </div>
          
          <div className="description-section">
            <h3>Description</h3>
            <p>{wallet.description || "No description provided"}</p>
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="btn secondary">Close</button>
          {!wallet.isVerified && isConnected && isFhevmInitialized && (
            <button 
              onClick={handleDecrypt} 
              disabled={isDecrypting}
              className="btn primary"
            >
              {isDecrypting ? "Processing..." : "Verify Decryption"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;