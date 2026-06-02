import { createContext, useEffect, useState } from "react";
import axios from 'axios'
import { toast } from 'react-toastify'

export const AppContext = createContext()

const AppContextProvider = (props) => {

      const currencySymbol = '$'
      // In dev, use relative URL so Vite proxies /api to backend (4000). In production, use env URL.
const backendUrl = import.meta.env.VITE_BACKEND_URL;

      const [doctors, setDoctors] = useState([])
      const [token, setToken] = useState(localStorage.getItem('utoken') ? localStorage.getItem('utoken') : false)
      const [clinicToken, setClinicToken] = useState(localStorage.getItem('ctoken') || false)
      const [clinicData, setClinicData] = useState(false)
      const [userData, setUserData] = useState(false)
      const [registeredWallet, setRegisteredWallet] = useState(localStorage.getItem('walletAddress') || '')

      const getDoctorsData = async () => {
            try {
                  const { data } = await axios.get(backendUrl + '/api/doctor/list')
                  if (data.success && Array.isArray(data.doctors)) {
                        setDoctors(data.doctors)
                  } else {
                        setDoctors([])
                  }
            } catch (error) {
                  console.log(error);
                  setDoctors([])
            }
      }

      const loadUserProfileData = async (req, res) => {
            try {
                  const { data } = await axios.get(backendUrl + '/api/user/get-profile', { headers: { utoken: token } })
                  if (data.success) {
                        setUserData(data.userData)
                  } else {
                        toast.error(data.message)
                  }

            } catch (error) {
                  console.log(error);
                  toast.error(error.message)
            }
      }

      const loadClinicProfileData = async () => {
            try {
                  const { data } = await axios.get(backendUrl + '/api/doctor/profile', { headers: { dtoken: clinicToken } })
                  if (data.success) {
                        setClinicData(data.profileData)
                  } else {
                        toast.error(data.message)
                  }
            } catch (error) {
                  console.log(error);
            }
      }

      const value = {
            doctors,
            getDoctorsData,
            currencySymbol,
            token,
            setToken,
            clinicToken,
            setClinicToken,
            clinicData,
            setClinicData,
            loadClinicProfileData,
            backendUrl,
            userData,
            setUserData,
            loadUserProfileData,
            registeredWallet,
            setRegisteredWallet,
      }

      useEffect(() => {
            getDoctorsData()
      }, [])

      useEffect(() => {
            if (token) {
                  loadUserProfileData()
            } else {
                  setUserData(false)
            }
      }, [token])

      useEffect(() => {
            if (clinicToken) {
                  loadClinicProfileData()
            } else {
                  setClinicData(false)
            }
      }, [clinicToken])

      // Keep backend continuously aware of the registered wallet via a custom header
      useEffect(() => {
            if (registeredWallet) {
                  axios.defaults.headers.common['x-wallet-address'] = registeredWallet
                  localStorage.setItem('walletAddress', registeredWallet)
            } else {
                  delete axios.defaults.headers.common['x-wallet-address']
                  localStorage.removeItem('walletAddress')
            }
      }, [registeredWallet])

      // If MetaMask account changes after login, immediately logout for security
      useEffect(() => {
            if (typeof window === 'undefined' || !window.ethereum) return

            const handleAccountsChanged = (accounts) => {
                  if (!token) return

                  // Don't auto-logout test accounts on MetaMask change
                  const testPatientEmail = import.meta.env.VITE_TEST_PATIENT_EMAIL
                  const testClinicEmail = import.meta.env.VITE_TEST_CLINIC_EMAIL
                  const userEmail = userData?.email || ''
                  if ((testPatientEmail && userEmail.toLowerCase() === testPatientEmail.toLowerCase()) ||
                      (testClinicEmail && userEmail.toLowerCase() === testClinicEmail.toLowerCase())) {
                        return
                  }

                  const active = (accounts && accounts[0] ? accounts[0] : '').toLowerCase()
                  const registered = (registeredWallet || userData?.walletAddress || '').toLowerCase()

                  if (active && registered && active !== registered) {
                        toast.warn('MetaMask account changed. You have been logged out. Please login again with your registered wallet.')
                        setToken(false)
                        setUserData(false)
                        setRegisteredWallet('')
                        localStorage.removeItem('utoken')
                        localStorage.removeItem('walletAddress')
                  }
            }

            window.ethereum.on('accountsChanged', handleAccountsChanged)
            return () => {
                  window.ethereum.removeListener('accountsChanged', handleAccountsChanged)
            }
      }, [token, registeredWallet, userData, setToken, setUserData, setRegisteredWallet])

      return (
            <AppContext.Provider value={value}>
                  {props.children}
            </AppContext.Provider>
      )
}

export default AppContextProvider