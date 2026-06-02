// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title PrescriptionAccessControl
 * @dev Manages access control for medical prescriptions stored on IPFS
 * Patients can grant/revoke access to doctors using their wallet addresses
 */
contract PrescriptionAccessControl {
    
    struct Prescription {
        string ipfsHash;           // IPFS hash of the prescription file
        address patient;           // Patient's wallet address
        address prescribingDoctor; // Doctor who created the prescription
        uint256 timestamp;         // When prescription was created
        bool exists;               // Check if prescription exists
    }
    
    // Mapping: prescriptionId => Prescription
    mapping(string => Prescription) public prescriptions;
    
    // Mapping: prescriptionId => doctorAddress => hasAccess
    mapping(string => mapping(address => bool)) public accessControl;
    
    // Mapping: patientAddress => prescriptionIds[]
    mapping(address => string[]) public patientPrescriptions;
    
    // Mapping: doctorAddress => sharedPrescriptionIds[]
    mapping(address => string[]) public doctorSharedPrescriptions;
    
    // Events
    event PrescriptionCreated(
        string indexed prescriptionId,
        address indexed patient,
        address indexed prescribingDoctor,
        string ipfsHash,
        uint256 timestamp
    );
    
    event AccessGranted(
        string indexed prescriptionId,
        address indexed patient,
        address indexed doctor,
        uint256 timestamp
    );
    
    event AccessRevoked(
        string indexed prescriptionId,
        address indexed patient,
        address indexed doctor,
        uint256 timestamp
    );
    
    /**
     * @dev Create a new prescription record
     * @param prescriptionId Unique identifier for the prescription
     * @param ipfsHash IPFS hash where prescription file is stored
     * @param patientAddress Patient's wallet address
     * @param prescribingDoctorAddress Doctor's wallet address who created it
     */
    function createPrescription(
        string memory prescriptionId,
        string memory ipfsHash,
        address patientAddress,
        address prescribingDoctorAddress
    ) public {
        require(!prescriptions[prescriptionId].exists, "Prescription already exists");
        require(bytes(ipfsHash).length > 0, "IPFS hash cannot be empty");
        require(patientAddress != address(0), "Invalid patient address");
        require(prescribingDoctorAddress != address(0), "Invalid doctor address");
        
        prescriptions[prescriptionId] = Prescription({
            ipfsHash: ipfsHash,
            patient: patientAddress,
            prescribingDoctor: prescribingDoctorAddress,
            timestamp: block.timestamp,
            exists: true
        });
        
        // Automatically grant access to the prescribing doctor
        accessControl[prescriptionId][prescribingDoctorAddress] = true;
        
        // Add to patient's prescription list
        patientPrescriptions[patientAddress].push(prescriptionId);
        
        // Add to doctor's shared prescriptions list
        doctorSharedPrescriptions[prescribingDoctorAddress].push(prescriptionId);
        
        emit PrescriptionCreated(
            prescriptionId,
            patientAddress,
            prescribingDoctorAddress,
            ipfsHash,
            block.timestamp
        );
        
        emit AccessGranted(
            prescriptionId,
            patientAddress,
            prescribingDoctorAddress,
            block.timestamp
        );
    }
    
    /**
     * @dev Grant access to a doctor for a specific prescription
     * @param prescriptionId The prescription ID
     * @param doctorAddress Doctor's wallet address to grant access to
     */
    function grantAccess(string memory prescriptionId, address doctorAddress) public {
        require(prescriptions[prescriptionId].exists, "Prescription does not exist");
        require(prescriptions[prescriptionId].patient == msg.sender, "Only patient can grant access");
        require(doctorAddress != address(0), "Invalid doctor address");
        require(!accessControl[prescriptionId][doctorAddress], "Access already granted");
        
        accessControl[prescriptionId][doctorAddress] = true;
        doctorSharedPrescriptions[doctorAddress].push(prescriptionId);
        
        emit AccessGranted(prescriptionId, msg.sender, doctorAddress, block.timestamp);
    }
    
    /**
     * @dev Revoke access from a doctor for a specific prescription
     * @param prescriptionId The prescription ID
     * @param doctorAddress Doctor's wallet address to revoke access from
     */
    function revokeAccess(string memory prescriptionId, address doctorAddress) public {
        require(prescriptions[prescriptionId].exists, "Prescription does not exist");
        require(prescriptions[prescriptionId].patient == msg.sender, "Only patient can revoke access");
        require(accessControl[prescriptionId][doctorAddress], "Access not granted");
        
        accessControl[prescriptionId][doctorAddress] = false;
        
        // Remove from doctor's shared prescriptions list
        _removeFromDoctorList(doctorAddress, prescriptionId);
        
        emit AccessRevoked(prescriptionId, msg.sender, doctorAddress, block.timestamp);
    }
    
    /**
     * @dev Check if a doctor has access to a prescription
     * @param prescriptionId The prescription ID
     * @param doctorAddress Doctor's wallet address
     * @return bool True if doctor has access
     */
    function hasAccess(string memory prescriptionId, address doctorAddress) public view returns (bool) {
        return accessControl[prescriptionId][doctorAddress];
    }
    
    /**
     * @dev Get prescription details
     * @param prescriptionId The prescription ID
     * @return ipfsHash IPFS hash of the prescription
     * @return patient Patient's address
     * @return prescribingDoctor Doctor who created it
     * @return timestamp When it was created
     */
    function getPrescription(string memory prescriptionId) public view returns (
        string memory ipfsHash,
        address patient,
        address prescribingDoctor,
        uint256 timestamp
    ) {
        require(prescriptions[prescriptionId].exists, "Prescription does not exist");
        Prescription memory p = prescriptions[prescriptionId];
        return (p.ipfsHash, p.patient, p.prescribingDoctor, p.timestamp);
    }
    
    /**
     * @dev Get all prescription IDs for a patient
     * @param patientAddress Patient's wallet address
     * @return Array of prescription IDs
     */
    function getPatientPrescriptions(address patientAddress) public view returns (string[] memory) {
        return patientPrescriptions[patientAddress];
    }
    
    /**
     * @dev Get all prescription IDs shared with a doctor
     * @param doctorAddress Doctor's wallet address
     * @return Array of prescription IDs
     */
    function getDoctorSharedPrescriptions(address doctorAddress) public view returns (string[] memory) {
        return doctorSharedPrescriptions[doctorAddress];
    }
    
    /**
     * @dev Internal function to remove prescription from doctor's list
     */
    function _removeFromDoctorList(address doctorAddress, string memory prescriptionId) private {
        string[] storage prescriptionIds = doctorSharedPrescriptions[doctorAddress];
        for (uint i = 0; i < prescriptionIds.length; i++) {
            if (keccak256(bytes(prescriptionIds[i])) == keccak256(bytes(prescriptionId))) {
                prescriptionIds[i] = prescriptionIds[prescriptionIds.length - 1];
                prescriptionIds.pop();
                break;
            }
        }
    }
}
