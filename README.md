# Confidential Multi-sig Wallet

The **Confidential Multi-sig Wallet** is a cutting-edge solution designed to enhance the security of digital transactions. Powered by **Zama's Fully Homomorphic Encryption technology**, this wallet allows users to manage multi-signature transactions while keeping the identities of signers and the current signing state confidential.

## The Challenge at Hand

In the rapidly evolving Web3 ecosystem, security is paramount. Users often struggle with the risks associated with revealing signer identities in multi-signature wallets, which can expose them to potential attacks or privacy breaches. Traditional multi-sig solutions can compromise user privacy, leaving sensitive information susceptible to the public eye.

## FHE: The Revolutionary Answer

With Zama's Fully Homomorphic Encryption (FHE), we can provide a groundbreaking solution to this privacy issue. FHE allows computations to be performed on encrypted data without ever revealing the raw information. Implemented using Zama’s open-source libraries, including **Concrete** and the **zama-fhe SDK**, our Confidential Multi-sig Wallet ensures that the identities of participants and the status of signatures remain hidden while allowing transactions to proceed securely.

## Core Features

- **Encrypted Signer List**: Only authorized users have access to the list of signers, keeping participation private.
- **FHE Threshold Logic**: Utilize threshold schemes to authenticate transactions without revealing signer identities.
- **Privacy Transaction Preview**: View transaction details without exposing sensitive information.
- **On-chain Encrypted Permission Transfer**: Seamlessly transfer permissions without compromising security.

## Technology Stack

- **Smart Contracts**: Solidity
- **Framework**: Hardhat/Foundry for development
- **FHE Library**: Zama's **zama-fhe SDK**
- **Programming Language**: JavaScript/TypeScript (for front-end interactions)
- **Node.js**: JavaScript runtime for server-side operations

## Project Structure

Here's the directory structure for the **FheMultiSig** project:plaintext
FheMultiSig/
│
├── contracts/
│   └── FheMultiSig.sol
│
├── scripts/
│   ├── deploy.js
│   └── interact.js
│
├── test/
│   └── FheMultiSig.test.js
│
├── package.json
├── hardhat.config.js
└── README.md

## Installation Instructions

Before setting up the project, ensure you have [Node.js](https://nodejs.org/) installed. Follow these steps to get started:

1. Download the project files without using `git clone`.
2. Navigate to the project directory in your terminal.
3. Run the following command to install dependencies:bash
   npm install
   This command will fetch all necessary libraries, including Zama's FHE libraries.

## Build & Run Guide

To compile, test, and run the **Confidential Multi-sig Wallet**, follow these commands in your terminal:

1. **Compile the Smart Contracts**:bash
   npx hardhat compile

2. **Run Tests**:bash
   npx hardhat test

3. **Deploy the Contract**:bash
   npx hardhat run scripts/deploy.js

4. **Interact with the Contract**:
   After deploying, you can use the `interact.js` script to interact with the functionalities of the wallet.

## Example Usage

Here's a simple code snippet illustrating how you can add a new signer to the wallet using the FHE capabilities:javascript
const { ethers } = require("hardhat");

async function addSigner(walletContract, newSigner) {
    const tx = await walletContract.addSigner(newSigner, {
        encrypt: true // Ensures the operation is secure
    });
    await tx.wait();
    console.log(`Signer ${newSigner} added successfully!`);
}

## Acknowledgements

### Powered by Zama

We extend our gratitude to the Zama team for their pioneering work in the realm of Fully Homomorphic Encryption. Their innovative open-source tools enable the creation of confidential blockchain applications, ensuring enhanced privacy and security for all users in the decentralized space.

---

With the **Confidential Multi-sig Wallet**, you can now operate securely in the Web3 world without sacrificing privacy. Enjoy the peace of mind that comes with utilizing state-of-the-art encryption technologies to protect your digital assets!