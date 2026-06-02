# ðŸ¥ CareMatrix Backend â€“ Powering Healthcare Appointments & Prescriptions ðŸš€

CareMatrix Backend is the **secure and scalable** API powering **CareMatrix**, a modern healthcare appointment and prescription management system.  
It handles **user authentication, doctor profiles, appointment bookings, prescriptions, and payments**, ensuring a seamless healthcare experience.  

ðŸ”¹ **Built with Node.js, Express, and MongoDB**  
ðŸ”¹ **Secure JWT authentication & role-based access**  
ðŸ”¹ **RESTful API for smooth frontend communication**  
ðŸ”¹ **Integrated Razorpay payment gateway**  

---

## ðŸŒ API Base URL  
ðŸ”— **[https://your-backend-api.com](https://your-backend-api.com)**  

ðŸ“¢ **Note:** This repository contains only the **backend** code.  
For the frontend, see the **CareMatrix-Frontend** folder in this workspace.

---

## ðŸ“– Table of Contents  
- [âœ¨ Features](#-features)  
- [ðŸ›  Technologies Used](#-technologies-used)  
- [âš™ï¸ API Endpoints](#-api-endpoints)  
- [ðŸš€ Installation](#-installation)  
- [ðŸ•¹ Usage](#-usage)  
- [ðŸ¤ Contributing](#-contributing)  
- [ðŸ“„ License](#-license)  

---

## âœ¨ Features  

âœ… **User Authentication** â€“ Secure JWT-based login & registration  
âœ… **Role-Based Access** â€“ Patients, Doctors, and Admins  
âœ… **Doctor Management** â€“ Add, update, and fetch doctor details  
âœ… **Appointment Scheduling** â€“ Book, reschedule, and cancel appointments  
âœ… **Prescription Management** â€“ Issue & store prescriptions digitally  
âœ… **Secure Payments** â€“ Integrated Razorpay for easy transactions  
âœ… **API Documentation** â€“ Comprehensive Swagger docs for developers  

---

## ðŸ›  Technologies Used  

- **Backend:** Node.js, Express.js  
- **Database:** MongoDB (Mongoose ORM)  
- **Authentication:** JWT (JSON Web Token)  
- **Payments:** Razorpay API  
- **Validation:** Joi for input validation  
- **Environment Management:** dotenv  
- **Logging:** Morgan  

---

## âš™ï¸ API Endpoints  

### **ðŸ”‘ Authentication**  
- `POST /api/auth/register` â€“ Register a new user  
- `POST /api/auth/login` â€“ Login & receive a JWT token  

### **ðŸ‘¨â€âš•ï¸ Doctor Management**  
- `GET /api/doctors` â€“ Fetch all doctors  
- `GET /api/doctors/:id` â€“ Get doctor details  
- `POST /api/doctors` â€“ Add a doctor (Admin)  
- `PUT /api/doctors/:id` â€“ Update doctor info (Admin)  
- `DELETE /api/doctors/:id` â€“ Remove a doctor (Admin)  

### **ðŸ“… Appointments**  
- `POST /api/appointments` â€“ Book an appointment  
- `GET /api/appointments/:id` â€“ Get appointment details  
- `PUT /api/appointments/:id` â€“ Reschedule/cancel an appointment  

### **ðŸ’Š Prescriptions**  
- `GET /api/prescriptions` â€“ View patient prescriptions  
- `POST /api/prescriptions` â€“ Issue a prescription (Doctor)  

### **ðŸ’³ Payments**  
- `POST /api/payments` â€“ Process payments via Razorpay  
- `GET /api/payments/:id` â€“ Get payment status  

ðŸ“Œ **More endpoints available in API documentation.**  

---

## ðŸš€ Installation  
1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd CareMatrix-Backend
   
2. **Install Dependencies**
    ```bash
    npm install

3. **Configure environment**
    ```bash
    PORT=5000
    MONGO_URI=your_mongodb_connection_string
    JWT_SECRET=your_jwt_secret
    RAZORPAY_KEY=your_razorpay_key
    RAZORPAY_SECRET=your_razorpay_secret

4. **Start the server**
     ```bash
     npm start

5. **Your API will be live at http://localhost:5000.**

## ðŸ•¹ Usage  

1ï¸âƒ£ **Register & Login** â€“ Authenticate users securely  
   - Patients and doctors can create accounts and log in using JWT-based authentication.  
   - Secure password hashing ensures data protection.  

2ï¸âƒ£ **Manage Doctors** â€“ Fetch & update doctor profiles  
   - Patients can browse a list of verified doctors based on specialty and availability.  
   - Admins can add, update, or remove doctor profiles.  

3ï¸âƒ£ **Book Appointments** â€“ Schedule & track medical visits  
   - Patients can select a doctor and book an available appointment slot.  
   - Appointments can be rescheduled or canceled if needed.  

4ï¸âƒ£ **Handle Prescriptions** â€“ Issue & view patient prescriptions  
   - Doctors can issue digital prescriptions after consultations.  
   - Patients can access their prescription history anytime.  

5ï¸âƒ£ **Process Payments** â€“ Secure transactions via Razorpay  
   - Patients can pay for consultations using Razorpay's secure payment gateway.  
   - Payment status and transaction details are stored for reference.
     

## ðŸ¤ Contributing

Contributions are welcome! Please follow these steps:

1. Fork the project.
2. 
3. Create your feature branch:
   ```bash
   git checkout -b feature/new-feature
   
4. Commit your changes:
   ```bash
   git commit -m "Add new feature"
   
5. Push to the branch:
    ```bash
    git push origin feature/new-feature
    
6. Open a Pull Request.
