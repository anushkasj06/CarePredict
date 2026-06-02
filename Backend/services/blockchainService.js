import { ethers } from 'ethers'

// Smart Contract ABI (Application Binary Interface)
const PRESCRIPTION_CONTRACT_ABI = [
  "function createPrescription(string prescriptionId, string ipfsHash, address patientAddress, address prescribingDoctorAddress) public",
  "function grantAccess(string prescriptionId, address doctorAddress) public",
  "function revokeAccess(string prescriptionId, address doctorAddress) public",
  "function hasAccess(string prescriptionId, address doctorAddress) public view returns (bool)",
  "function getPrescription(string prescriptionId) public view returns (string ipfsHash, address patient, address prescribingDoctor, uint256 timestamp)",
  "function getPatientPrescriptions(address patientAddress) public view returns (string[] memory)",
  "function getDoctorSharedPrescriptions(address doctorAddress) public view returns (string[] memory)",
  "event PrescriptionCreated(string indexed prescriptionId, address indexed patient, address indexed prescribingDoctor, string ipfsHash, uint256 timestamp)",
  "event AccessGranted(string indexed prescriptionId, address indexed patient, address indexed doctor, uint256 timestamp)",
  "event AccessRevoked(string indexed prescriptionId, address indexed patient, address indexed doctor, uint256 timestamp)"
]

// Get provider and contract instance
const getContract = () => {
  try {
    // Use environment variables for blockchain configuration
    const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || 'http://localhost:8545'
    const contractAddress = process.env.PRESCRIPTION_CONTRACT_ADDRESS
    const privateKey = process.env.BLOCKCHAIN_PRIVATE_KEY
    
    if (!contractAddress) {
      console.warn('Prescription contract address not configured')
      return null
    }
    
    const provider = new ethers.providers.JsonRpcProvider(rpcUrl)
    
    // If private key is provided, use wallet for transactions
    if (privateKey) {
      const wallet = new ethers.Wallet(privateKey, provider)
      return new ethers.Contract(contractAddress, PRESCRIPTION_CONTRACT_ABI, wallet)
    }
    
    // Otherwise, read-only contract
    return new ethers.Contract(contractAddress, PRESCRIPTION_CONTRACT_ABI, provider)
  } catch (error) {
    console.error('Error initializing blockchain contract:', error.message)
    return null
  }
}

// Check if blockchain is configured
export const isBlockchainConfigured = () => {
  return !!(process.env.PRESCRIPTION_CONTRACT_ADDRESS && process.env.BLOCKCHAIN_PRIVATE_KEY)
}

// Create prescription record on blockchain
export const createPrescriptionOnChain = async (prescriptionId, ipfsHash, patientAddress, doctorAddress) => {
  try {
    if (!isBlockchainConfigured()) {
      console.log('Blockchain not configured, skipping on-chain storage')
      return null
    }
    
    const contract = getContract()
    if (!contract) {
      throw new Error('Contract not initialized')
    }
    
    console.log('Creating prescription on blockchain:', {
      prescriptionId,
      ipfsHash,
      patientAddress,
      doctorAddress
    })
    
    const tx = await contract.createPrescription(
      prescriptionId,
      ipfsHash,
      patientAddress,
      doctorAddress
    )
    
    console.log('Transaction sent:', tx.hash)
    const receipt = await tx.wait()
    console.log('Transaction confirmed:', receipt.transactionHash)
    
    return receipt.transactionHash
  } catch (error) {
    console.error('Error creating prescription on blockchain:', error.message)
    throw error
  }
}

// Grant access to a doctor
export const grantAccessOnChain = async (prescriptionId, doctorAddress, patientPrivateKey) => {
  try {
    if (!isBlockchainConfigured()) {
      console.log('Blockchain not configured, skipping access grant')
      return null
    }
    
    const provider = new ethers.providers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL || 'http://localhost:8545')
    const wallet = new ethers.Wallet(patientPrivateKey, provider)
    const contract = new ethers.Contract(
      process.env.PRESCRIPTION_CONTRACT_ADDRESS,
      PRESCRIPTION_CONTRACT_ABI,
      wallet
    )
    
    console.log('Granting access on blockchain:', { prescriptionId, doctorAddress })
    
    const tx = await contract.grantAccess(prescriptionId, doctorAddress)
    const receipt = await tx.wait()
    
    console.log('Access granted, tx:', receipt.transactionHash)
    return receipt.transactionHash
  } catch (error) {
    console.error('Error granting access on blockchain:', error.message)
    throw error
  }
}

// Revoke access from a doctor
export const revokeAccessOnChain = async (prescriptionId, doctorAddress, patientPrivateKey) => {
  try {
    if (!isBlockchainConfigured()) {
      console.log('Blockchain not configured, skipping access revoke')
      return null
    }
    
    const provider = new ethers.providers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL || 'http://localhost:8545')
    const wallet = new ethers.Wallet(patientPrivateKey, provider)
    const contract = new ethers.Contract(
      process.env.PRESCRIPTION_CONTRACT_ADDRESS,
      PRESCRIPTION_CONTRACT_ABI,
      wallet
    )
    
    console.log('Revoking access on blockchain:', { prescriptionId, doctorAddress })
    
    const tx = await contract.revokeAccess(prescriptionId, doctorAddress)
    const receipt = await tx.wait()
    
    console.log('Access revoked, tx:', receipt.transactionHash)
    return receipt.transactionHash
  } catch (error) {
    console.error('Error revoking access on blockchain:', error.message)
    throw error
  }
}

// Check if doctor has access
export const checkAccessOnChain = async (prescriptionId, doctorAddress) => {
  try {
    if (!isBlockchainConfigured()) {
      return false
    }
    
    const contract = getContract()
    if (!contract) {
      return false
    }
    
    const hasAccess = await contract.hasAccess(prescriptionId, doctorAddress)
    return hasAccess
  } catch (error) {
    console.error('Error checking access on blockchain:', error.message)
    return false
  }
}

// Get prescription from blockchain
export const getPrescriptionFromChain = async (prescriptionId) => {
  try {
    if (!isBlockchainConfigured()) {
      return null
    }
    
    const contract = getContract()
    if (!contract) {
      return null
    }
    
    const [ipfsHash, patient, prescribingDoctor, timestamp] = await contract.getPrescription(prescriptionId)
    
    return {
      ipfsHash,
      patient,
      prescribingDoctor,
      timestamp: timestamp.toNumber()
    }
  } catch (error) {
    console.error('Error getting prescription from blockchain:', error.message)
    return null
  }
}

// Get all prescriptions for a patient
export const getPatientPrescriptionsFromChain = async (patientAddress) => {
  try {
    if (!isBlockchainConfigured()) {
      return []
    }
    
    const contract = getContract()
    if (!contract) {
      return []
    }
    
    const prescriptionIds = await contract.getPatientPrescriptions(patientAddress)
    return prescriptionIds
  } catch (error) {
    console.error('Error getting patient prescriptions from blockchain:', error.message)
    return []
  }
}

// Get all prescriptions shared with a doctor
export const getDoctorSharedPrescriptionsFromChain = async (doctorAddress) => {
  try {
    if (!isBlockchainConfigured()) {
      return []
    }
    
    const contract = getContract()
    if (!contract) {
      return []
    }
    
    const prescriptionIds = await contract.getDoctorSharedPrescriptions(doctorAddress)
    return prescriptionIds
  } catch (error) {
    console.error('Error getting doctor shared prescriptions from blockchain:', error.message)
    return []
  }
}
