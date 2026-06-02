import jwt from 'jsonwebtoken'
import userModel from '../models/userModel.js'

const authUser = async (req, res, next) => {
    try {
        const token = req.headers.utoken
        if (!token) {
            return res.status(403).json({ success: false, message: 'Not Authorized. Login Again' })
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        req.body.userId = decoded.id

        // Continuous wallet binding check — skip for dev test account
        const headerWallet = (req.headers['x-wallet-address'] || '').toString().toLowerCase()
        if (headerWallet) {
            const user = await userModel.findById(decoded.id).select('walletAddress email')
            const isTestPatient = process.env.TEST_PATIENT_EMAIL && user?.email === process.env.TEST_PATIENT_EMAIL
            if (!isTestPatient && user && user.walletAddress && user.walletAddress.toLowerCase() !== headerWallet) {
                return res.status(403).json({
                    success: false,
                    message:
                        'Active wallet does not match your registered wallet. Please switch MetaMask back to your registered account to continue.',
                })
            }
        }

        next()
    } catch (error) {
        console.error(error)
        return res.status(403).json({ success: false, message: error.message })
    }
}

export default authUser