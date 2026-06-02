import prescriptionModel from '../models/prescriptionModel.js'
import appointmentModel from '../models/appointmentModel.js'
import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import { uploadToPinata } from '../services/pinataService.js'
import { createPrescriptionOnChain, isBlockchainConfigured } from '../services/blockchainService.js'
import axios from 'axios'
import fs from 'fs'
import path from 'path'

// Create a new prescription - Simple PDF upload only
const createPrescription = async (req, res) => {
      try {
            // Get docId from req (set by authDoctor middleware) - more reliable for file uploads
            const docId = req.docId || req.body.docId
            const { appointmentId, prescriptionDescription, followUpDate } = req.body
            const fileUpload = req.file

            console.log('\n' + '='.repeat(60))
            console.log('📋 PRESCRIPTION UPLOAD REQUEST')
            console.log('='.repeat(60))
            console.log('Doctor ID:', docId)
            console.log('Appointment ID:', appointmentId)
            console.log('Prescription Description:', prescriptionDescription)
            console.log('Follow-up Date:', followUpDate)
            console.log('File Uploaded:', !!fileUpload)
            if (fileUpload) {
                  console.log('File Name:', fileUpload.originalname)
                  console.log('File Size:', (fileUpload.size / 1024).toFixed(2), 'KB')
                  console.log('File Type:', fileUpload.mimetype)
            }
            console.log('='.repeat(60) + '\n')

            // Validate docId
            if (!docId) {
                  return res.json({ success: false, message: 'Doctor authentication failed. Please login again.' })
            }

            if (!appointmentId) {
                  return res.json({ success: false, message: 'Appointment ID is required' })
            }

            if (!fileUpload) {
                  return res.json({ success: false, message: 'Please upload a prescription file (PDF/Image)' })
            }

            if (!prescriptionDescription || !prescriptionDescription.trim()) {
                  return res.json({ success: false, message: 'Prescription description is required' })
            }

            if (!followUpDate) {
                  return res.json({ success: false, message: 'Follow-up date is required' })
            }

            const appointment = await appointmentModel.findById(appointmentId)
            if (!appointment) {
                  console.log('❌ Appointment not found:', appointmentId)
                  return res.json({ success: false, message: 'Appointment not found' })
            }

            console.log('✅ Appointment Found')
            console.log('Patient:', appointment.userData?.name)
            console.log('Doctor ID in Appointment:', appointment.docId)
            console.log('Logged in Doctor ID:', docId)

            // Validate appointment has docId
            if (!appointment.docId) {
                  return res.json({ success: false, message: 'Appointment has no doctor assigned' })
            }

            // Compare doctor IDs (both as strings)
            const appointmentDoctorId = String(appointment.docId)
            const loggedInDoctorId = String(docId)

            if (appointmentDoctorId !== loggedInDoctorId) {
                  console.log('\n❌ AUTHORIZATION FAILED')
                  console.log('Appointment belongs to doctor:', appointmentDoctorId)
                  console.log('You are logged in as doctor:', loggedInDoctorId)
                  console.log('='.repeat(60) + '\n')
                  return res.json({ 
                        success: false, 
                        message: 'This appointment belongs to a different doctor. You can only create prescriptions for your own appointments.'
                  })
            }

            console.log('✅ Authorization Passed\n')

            // Check if prescription already exists for this appointment
            const existing = await prescriptionModel.findOne({ appointmentId })
            if (existing) {
                  return res.json({ success: false, message: 'Prescription already exists for this appointment' })
            }

            // Get doctor and patient wallet addresses
            const doctor = await doctorModel.findById(docId)
            const patient = await userModel.findById(appointment.userId)

            if (!doctor) {
                  return res.json({ success: false, message: 'Doctor not found' })
            }

            if (!patient) {
                  return res.json({ success: false, message: 'Patient not found' })
            }

            // Wallet addresses are optional for prescription creation
            const doctorWallet = doctor.walletAddress || '0x0000000000000000000000000000000000000000'
            const patientWallet = patient.walletAddress || '0x0000000000000000000000000000000000000000'

            console.log('📤 Uploading to IPFS via Pinata...')
            
            // Upload prescription file to IPFS via Pinata
            const ipfsResult = await uploadToPinata(
                  fileUpload.path,
                  `prescription_${appointmentId}_${Date.now()}.pdf`,
                  {
                        appointmentId,
                        patientId: appointment.userId,
                        doctorId: docId,
                        type: 'prescription',
                        patientName: appointment.userData?.name || 'Unknown',
                        doctorName: doctor.name || 'Unknown',
                        prescriptionDescription,
                        followUpDate
                  }
            )

            console.log('✅ IPFS Upload Success!')
            console.log('IPFS Hash:', ipfsResult.ipfsHash)
            console.log('Pinata URL:', ipfsResult.url)
            console.log('')

            // Create prescription in database
            const prescription = new prescriptionModel({
                  appointmentId,
                  docId,
                  userId: appointment.userId,
                  diagnosis: prescriptionDescription,
                  medications: [],
                  instructions: prescriptionDescription,
                  followUpDate: followUpDate,
                  ipfsHash: ipfsResult.ipfsHash,
                  pinataUrl: ipfsResult.url,
                  patientWalletAddress: patientWallet,
                  doctorWalletAddress: doctorWallet,
                  sharedWith: [
                        {
                              doctorId: docId,
                              doctorWalletAddress: doctorWallet,
                              doctorName: doctor.name || 'Unknown',
                              grantedAt: new Date(),
                              isActive: true
                        }
                  ],
                  fileUrl: ipfsResult.url,
                  patientData: appointment.userData,
                  doctorData: appointment.docData,
            })

            await prescription.save()

            console.log('💾 Prescription Saved to Database')
            console.log('Prescription ID:', prescription._id)
            console.log('')

            // Mark appointment as completed
            appointment.isCompleted = true
            await appointment.save()
            console.log('✅ Appointment Marked as Completed\n')

            // Send webhook notification
            try {
                  console.log('\n' + '='.repeat(60))
                  console.log('🚀 WEBHOOK NOTIFICATION STARTING')
                  console.log('='.repeat(60))
                  
                  const webhookData = {
                        patient_name: appointment.userData?.name || 'Unknown',
                        phone: patient.phone || patient.whatsappNumber || '0000000000',
                        prescription: prescriptionDescription,
                        follow_up_date: followUpDate,
                        status: 'pending',
                        summary: 'Remaining'
                  }
                  
                  console.log('📦 Webhook Payload:')
                  console.log(JSON.stringify(webhookData, null, 2))
                  console.log('\n🌐 Webhook URL: https://om0.app.n8n.cloud/webhook/add-prescription')
                  console.log('⏱️  Timeout: 10 seconds')
                  console.log('\n⏳ Sending POST request...\n')
                  
                  const webhookResponse = await axios.post(
                        'https://om0.app.n8n.cloud/webhook/add-prescription',
                        webhookData,
                        {
                              headers: {
                                    'Content-Type': 'application/json'
                              },
                              timeout: 10000 // 10 second timeout
                        }
                  )
                  
                  console.log('✅ WEBHOOK SUCCESS!')
                  console.log('='.repeat(60))
                  console.log('📥 Response Status:', webhookResponse.status)
                  console.log('📥 Response Data:', JSON.stringify(webhookResponse.data, null, 2))
                  console.log('='.repeat(60) + '\n')
            } catch (webhookError) {
                  console.log('\n' + '='.repeat(60))
                  console.log('❌ WEBHOOK FAILED!')
                  console.log('='.repeat(60))
                  console.log('Error Type:', webhookError.code || 'Unknown')
                  console.log('Error Message:', webhookError.message)
                  if (webhookError.response) {
                        console.log('Response Status:', webhookError.response.status)
                        console.log('Response Data:', webhookError.response.data)
                  }
                  console.log('='.repeat(60))
                  console.log('⚠️  Prescription saved successfully, but webhook notification failed.')
                  console.log('⚠️  This is not critical - prescription is still stored in database.')
                  console.log('='.repeat(60) + '\n')
                  // Continue even if webhook fails - prescription is saved
            }

            // Store on blockchain if configured
            if (isBlockchainConfigured() && doctorWallet !== '0x0000000000000000000000000000000000000000' && patientWallet !== '0x0000000000000000000000000000000000000000') {
                  try {
                        console.log('⛓️  Storing on Blockchain...')
                        const txHash = await createPrescriptionOnChain(
                              prescription._id.toString(),
                              ipfsResult.ipfsHash,
                              patientWallet,
                              doctorWallet
                        )
                        
                        prescription.blockchainTxHash = txHash
                        prescription.blockchainRecorded = true
                        await prescription.save()
                        console.log('✅ Blockchain Success!')
                        console.log('Transaction Hash:', txHash)
                        console.log('')
                  } catch (blockchainError) {
                        console.log('⚠️  Blockchain storage failed:', blockchainError.message)
                        console.log('⚠️  Continuing without blockchain (prescription saved in DB)\n')
                        // Continue even if blockchain fails - prescription is saved in DB
                  }
            } else {
                  console.log('⏭️  Blockchain Skipped (not configured or missing wallet addresses)\n')
            }

            console.log('='.repeat(60))
            console.log('✅ PRESCRIPTION UPLOAD COMPLETE')
            console.log('='.repeat(60) + '\n')

            res.json({ 
                  success: true, 
                  message: 'Prescription uploaded and stored on IPFS successfully! Appointment marked as completed.',
                  prescription: {
                        id: prescription._id,
                        ipfsHash: ipfsResult.ipfsHash,
                        pinataUrl: ipfsResult.url,
                        blockchainRecorded: prescription.blockchainRecorded
                  }
            })
      } catch (error) {
            console.log('\n' + '='.repeat(60))
            console.log('❌ PRESCRIPTION UPLOAD ERROR')
            console.log('='.repeat(60))
            console.error('Error:', error.message)
            console.error('Stack:', error.stack)
            console.log('='.repeat(60) + '\n')
            res.json({ success: false, message: error.message })
      }
}

// Get all prescriptions shared with this doctor (access control)
const getDoctorPrescriptions = async (req, res) => {
      try {
            const docId = req.docId || req.body.docId
            
            if (!docId) {
                  return res.json({ success: false, message: 'Doctor authentication failed' })
            }
            
            // Get doctor's wallet address
            const doctor = await doctorModel.findById(docId)
            if (!doctor) {
                  return res.json({ success: false, message: 'Doctor not found' })
            }

            console.log('=== Get Doctor Prescriptions ===')
            console.log('Doctor ID:', docId)
            console.log('Doctor Name:', doctor.name)
            console.log('Doctor Wallet:', doctor.walletAddress)

            if (!doctor.walletAddress) {
                  return res.json({ success: false, message: 'Doctor wallet address not found. Please update your profile.' })
            }

            // Normalize wallet address for comparison
            const normalizedWallet = doctor.walletAddress.toLowerCase()

            // Find prescriptions where doctor has active access (case-insensitive wallet comparison)
            const prescriptions = await prescriptionModel.find({
                  'sharedWith': {
                        $elemMatch: {
                              doctorWalletAddress: { $regex: new RegExp(`^${normalizedWallet}$`, 'i') },
                              isActive: true
                        }
                  }
            }).sort({ createdAt: -1 })

            console.log('Found prescriptions:', prescriptions.length)

            res.json({ success: true, prescriptions })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

// Get prescription for a specific appointment
const getPrescriptionByAppointment = async (req, res) => {
      try {
            const docId = req.docId || req.body.docId
            const { appointmentId } = req.params

            if (!docId) {
                  return res.json({ success: false, message: 'Doctor authentication failed' })
            }

            const prescription = await prescriptionModel.findOne({ appointmentId, docId })
            res.json({ success: true, prescription: prescription || null })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

// Patient fetches their own prescriptions
const getPatientPrescriptions = async (req, res) => {
      try {
            const { userId } = req.body
            const prescriptions = await prescriptionModel.find({ userId }).sort({ createdAt: -1 })
            res.json({ success: true, prescriptions })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

// Grant access to a doctor using their wallet address
const grantAccess = async (req, res) => {
      try {
            const { userId } = req.body
            const { prescriptionId, doctorWalletAddress } = req.body

            if (!prescriptionId || !doctorWalletAddress) {
                  return res.json({ success: false, message: 'Prescription ID and doctor wallet address are required' })
            }

            // Normalize wallet address to lowercase for comparison
            const normalizedWalletAddress = doctorWalletAddress.toLowerCase()

            const prescription = await prescriptionModel.findById(prescriptionId)
            if (!prescription) {
                  return res.json({ success: false, message: 'Prescription not found' })
            }

            if (prescription.userId !== userId) {
                  return res.json({ success: false, message: 'Not authorized' })
            }

            // Check if already shared with this doctor
            const existingShare = prescription.sharedWith.find(
                  s => s.doctorWalletAddress && s.doctorWalletAddress.toLowerCase() === normalizedWalletAddress && s.isActive
            )
            if (existingShare) {
                  return res.json({ success: false, message: 'Access already granted to this doctor' })
            }

            // Find doctor by wallet address (case-insensitive)
            const doctor = await doctorModel.findOne({ 
                  walletAddress: { $regex: new RegExp(`^${normalizedWalletAddress}$`, 'i') }
            })
            
            console.log('=== Grant Access ===')
            console.log('Looking for wallet:', normalizedWalletAddress)
            console.log('Doctor found:', doctor ? doctor.name : 'Not found')

            prescription.sharedWith.push({
                  doctorId: doctor ? doctor._id.toString() : null,
                  doctorWalletAddress: normalizedWalletAddress,
                  doctorName: doctor ? doctor.name : `Doctor (${normalizedWalletAddress.substring(0, 10)}...)`,
                  grantedAt: new Date(),
                  isActive: true
            })

            await prescription.save()

            res.json({ 
                  success: true, 
                  message: doctor 
                        ? `Access granted to Dr. ${doctor.name}` 
                        : 'Access granted. Doctor will see this prescription when they login.'
            })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

// Revoke access from a doctor
const revokeAccess = async (req, res) => {
      try {
            const { userId } = req.body
            const { prescriptionId, doctorWalletAddress } = req.body

            if (!prescriptionId || !doctorWalletAddress) {
                  return res.json({ success: false, message: 'Prescription ID and doctor wallet address are required' })
            }

            // Normalize wallet address
            const normalizedWalletAddress = doctorWalletAddress.toLowerCase()

            const prescription = await prescriptionModel.findById(prescriptionId)
            if (!prescription) {
                  return res.json({ success: false, message: 'Prescription not found' })
            }

            if (prescription.userId !== userId) {
                  return res.json({ success: false, message: 'Not authorized' })
            }

            // Find and revoke access (case-insensitive)
            const shareIndex = prescription.sharedWith.findIndex(
                  s => s.doctorWalletAddress && s.doctorWalletAddress.toLowerCase() === normalizedWalletAddress && s.isActive
            )

            if (shareIndex === -1) {
                  return res.json({ success: false, message: 'Access not found or already revoked' })
            }

            prescription.sharedWith[shareIndex].isActive = false
            prescription.sharedWith[shareIndex].revokedAt = new Date()

            await prescription.save()

            res.json({ success: true, message: 'Access revoked successfully' })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

export {
      createPrescription,
      getDoctorPrescriptions,
      getPrescriptionByAppointment,
      getPatientPrescriptions,
      grantAccess,
      revokeAccess
}
