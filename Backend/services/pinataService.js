import axios from 'axios'
import fs from 'fs'
import FormData from 'form-data'

// Reuse the same env-style credentials as MediChain.
// Prefer backend-specific PINATA_JWT/IPFS_GATEWAY, but fall back to Vite-style vars if present.
const PINATA_JWT = process.env.PINATA_JWT || process.env.VITE_PINATA_JWT
const IPFS_GATEWAY = process.env.IPFS_GATEWAY || process.env.VITE_IPFS_GATEWAY || 'https://gateway.pinata.cloud/ipfs/'

// Upload a local file path to Pinata IPFS using the same JWT-style credentials as MediChain
export const uploadToPinata = async (filePath, fileName, metadata = {}) => {
  if (!PINATA_JWT) {
    throw new Error('PINATA_JWT is not configured. Please add it to your backend .env using the same credentials as MediChain.')
  }

  console.log('📤 Preparing file for Pinata upload...')
  console.log('File Path:', filePath)
  console.log('File Name:', fileName)
  console.log('Metadata (will be stored in DB, not sent to Pinata):', JSON.stringify(metadata, null, 2))

  const formData = new FormData()
  formData.append('file', fs.createReadStream(filePath))

  // Simplified metadata - only file name
  const pinataMetadata = {
    name: fileName
  }

  console.log('📦 Pinata Metadata (minimal):', JSON.stringify(pinataMetadata, null, 2))

  formData.append('pinataMetadata', JSON.stringify(pinataMetadata))

  formData.append(
    'pinataOptions',
    JSON.stringify({
      cidVersion: 0
    })
  )

  console.log('🌐 Sending to Pinata API...')

  try {
    const response = await axios.post('https://api.pinata.cloud/pinning/pinFileToIPFS', formData, {
      maxBodyLength: Infinity,
      headers: {
        Authorization: `Bearer ${PINATA_JWT}`,
        ...formData.getHeaders()
      }
    })

    const { IpfsHash, PinSize, Timestamp } = response.data

    console.log('✅ Pinata Upload Success!')
    console.log('IPFS Hash:', IpfsHash)
    console.log('Pin Size:', PinSize, 'bytes')

    return {
      ipfsHash: IpfsHash,
      url: `${IPFS_GATEWAY}${IpfsHash}`,
      size: PinSize,
      timestamp: Timestamp
    }
  } catch (error) {
    console.error('❌ Pinata Upload Failed!')
    console.error('Status:', error.response?.status)
    console.error('Status Text:', error.response?.statusText)
    console.error('Error Data:', JSON.stringify(error.response?.data, null, 2))
    console.error('Error Message:', error.message)
    throw error
  }
}

export const getIPFSUrl = (ipfsHash) => {
  if (!ipfsHash) return null
  const hash = ipfsHash.replace('ipfs://', '')
  return `${IPFS_GATEWAY}${hash}`
}

export default {
  uploadToPinata,
  getIPFSUrl
}
