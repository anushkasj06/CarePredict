import jwt from 'jsonwebtoken'
import doctorModel from '../models/doctorModel.js'

const authDoctor = async (req, res, next) => {
    try {
        const { dtoken } = req.headers
        if (!dtoken) {
            return res.status(403).json({ success: false, message: 'Not Authorized. Login Again' })
        }

        const decoded = jwt.verify(dtoken, process.env.JWT_SECRET)
        
        // Set docId in both req.body and req (for file uploads where body might not be parsed yet)
        req.body.docId = decoded.id
        req.docId = decoded.id  // Add this for reliable access

        // Continuous wallet binding check — skip for dev test clinic
        const headerWallet = (req.headers['x-wallet-address'] || '').toString().toLowerCase()
        if (headerWallet) {
            const doctor = await doctorModel.findById(decoded.id).select('walletAddress email')
            const isTestClinic = process.env.TEST_CLINIC_EMAIL && doctor?.email === process.env.TEST_CLINIC_EMAIL
            if (!isTestClinic && doctor && doctor.walletAddress && doctor.walletAddress.toLowerCase() !== headerWallet) {
                return res.status(403).json({
                    success: false,
                    message:
                        'Active wallet does not match your registered clinic wallet. Please switch MetaMask back to your registered account to continue.',
                })
            }
        }

        next()
    } catch (error) {
        console.error(error)
        return res.status(403).json({ success: false, message: error.message })
    }
}

export default authDoctor