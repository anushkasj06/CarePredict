import React, { useContext } from 'react'
import { Route, Routes, Navigate, useLocation } from 'react-router-dom'
import { AppContext } from './context/AppContext'
import Home from './pages/Home'
import Doctors from './pages/Doctors'
import Login from './pages/Login'
import About from './pages/About'
import Contact from './pages/Contact'
import MyProfile from './pages/MyProfile'
import MyAppointments from './pages/MyAppointments'
import Appointment from './pages/Appointment'
import UserDashboard from './pages/UserDashboard'
import HealthRecords from './pages/HealthRecords'
import ActivityTracker from './pages/ActivityTracker'
import HeartHealth from './pages/HeartHealth'
import Analytics from './pages/Analytics'
import Settings from './pages/Settings'
import HealthPrediction from './pages/HealthPrediction'
import DiabetesRisk from './pages/DiabetesRisk'
import HeartDiseaseRisk from './pages/HeartDiseaseRisk'
import DietPlan from './pages/DietPlan'
import Navbar from './components/Navbar'
import Chatbot from './components/Chatbot'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import PageNotFound from './pages/PageNotFound'
import PrivacyPolicyPage from './pages/PrivacyPolicy'
import TermsOfServicePage from './pages/TermsOfService'
import MedicalDisclaimerPage from './pages/MedicalDisclaimer'

// Clinic Dashboard
import ClinicLayout from './components/ClinicLayout'
import ClinicDashboard from './pages/clinic/ClinicDashboard'
import ClinicAppointments from './pages/clinic/ClinicAppointments'
import ClinicPrescriptions from './pages/clinic/ClinicPrescriptions'
import ClinicPatientRecords from './pages/clinic/ClinicPatientRecords'
import ClinicProfile from './pages/clinic/ClinicProfile'

const HomeOrRedirect = () => {
  const { token } = useContext(AppContext)
  if (token) return <Navigate to="/user-dashboard" replace />
  return <Home />
}

const App = () => {
  const location = useLocation()
  const isClinicRoute = location.pathname.startsWith('/clinic-')
  const fullWidthUserRoutes = [
    '/user-dashboard',
    '/health-records',
    '/activity-tracker',
    '/health-prediction',
    '/diet-plan',
    '/settings',
  ]

  const isFullWidthUserRoute = fullWidthUserRoutes.some((path) =>
    location.pathname === path || location.pathname.startsWith(path + '/')
  )

  return (
    <div className={isClinicRoute || isFullWidthUserRoute ? '' : 'mx-4 sm:mx-[10%]'}>
      <ToastContainer />
      {!isClinicRoute && <Navbar />}

      <Routes>
        <Route path='/' element={<HomeOrRedirect />} />
        <Route path='/doctors' element={<Doctors />} />
        <Route path='/doctors/:speciality' element={<Doctors />} />
        <Route path='/login' element={<Login />} />
        <Route path='/user-dashboard' element={<UserDashboard />} />
        <Route path='/health-records' element={<HealthRecords />} />
        <Route path='/activity-tracker' element={<ActivityTracker />} />
        <Route path='/heart-health' element={<HeartHealth />} />
        <Route path='/analytics' element={<Analytics />} />
        <Route path='/settings' element={<Settings />} />
        <Route path='/health-prediction' element={<HealthPrediction />} />
        <Route path='/health-prediction/diabetes' element={<DiabetesRisk />} />
        <Route path='/health-prediction/heart' element={<HeartDiseaseRisk />} />
        <Route path='/diet-plan' element={<DietPlan />} />
        <Route path='/about' element={<About />} />
        <Route path='/contact' element={<Contact />} />
        <Route path='/my-profile' element={<MyProfile />} />
        <Route path='/my-appointments' element={<MyAppointments />} />
        <Route path='/appointment/:docId' element={<Appointment />} />
        <Route path='/privacy' element={<PrivacyPolicyPage />} />
        <Route path='/terms' element={<TermsOfServicePage />} />
        <Route path='/disclaimer' element={<MedicalDisclaimerPage />} />

        {/* Clinic Dashboard Routes */}
        <Route element={<ClinicLayout />}>
          <Route path='/clinic-dashboard' element={<ClinicDashboard />} />
          <Route path='/clinic-appointments' element={<ClinicAppointments />} />
          <Route path='/clinic-prescriptions' element={<ClinicPrescriptions />} />
          <Route path='/clinic-patients' element={<ClinicPatientRecords />} />
          <Route path='/clinic-profile' element={<ClinicProfile />} />
        </Route>

        <Route path='*' element={<PageNotFound />} />
      </Routes>

      {!isClinicRoute && <Chatbot />}
    </div>
  )
}

export default App