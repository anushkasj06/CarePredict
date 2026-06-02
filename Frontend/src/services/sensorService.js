import axios from 'axios'

export async function sendMobileSensorData(token, payload) {
  try {
    const res = await axios.post('/api/user/sensor-data', payload, {
      headers: {
        utoken: token,
        'Content-Type': 'application/json'
      }
    })
    return res.data
  } catch (error) {
    console.error('Error sending mobile sensor data', error)
    return { success: false, message: error.message }
  }
}
