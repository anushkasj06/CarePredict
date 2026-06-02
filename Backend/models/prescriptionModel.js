import mongoose from 'mongoose'

const prescriptionSchema = new mongoose.Schema({
      appointmentId: { type: String, required: true },
      docId: { type: String, required: true },
      userId: { type: String, required: true },

      // Prescription details
      diagnosis: { type: String, required: true },
      medications: [
            {
                  name: { type: String, required: true },
                  dosage: { type: String, required: true },
                  frequency: { type: String, required: true },
                  duration: { type: String, required: true },
                  notes: { type: String, default: '' }
            }
      ],
      instructions: { type: String, default: '' },
      followUpDate: { type: String, default: '' },

      // IPFS Storage (Pinata)
      ipfsHash: { type: String, required: true }, // IPFS hash of prescription file
      pinataUrl: { type: String, required: true }, // Full Pinata gateway URL
      
      // Blockchain Storage
      blockchainTxHash: { type: String }, // Transaction hash on blockchain
      blockchainRecorded: { type: Boolean, default: false },
      
      // Access Control
      patientWalletAddress: { type: String, default: '0x0000000000000000000000000000000000000000' },
      doctorWalletAddress: { type: String, default: '0x0000000000000000000000000000000000000000' },
      sharedWith: [
            {
                  doctorId: { type: String },
                  doctorWalletAddress: { type: String },
                  doctorName: { type: String },
                  grantedAt: { type: Date, default: Date.now },
                  revokedAt: { type: Date },
                  isActive: { type: Boolean, default: true }
            }
      ],

      // File upload (optional PDF/image)
      fileUrl: { type: String, default: '' },

      // Snapshot of patient and doctor info at the time of prescription
      patientData: { type: Object },
      doctorData: { type: Object },

      createdAt: { type: Date, default: Date.now }
})

const prescriptionModel = mongoose.models.prescription || mongoose.model('prescription', prescriptionSchema)

export default prescriptionModel
