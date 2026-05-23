// File: services/api.js

import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// 🔑 Using the remembered base URL as the default
export const apiUrl = process.env.API_URL || "http://10.120.42.32:8000/api/"; 

// Storage helper
async function getFromStorage(key) {
    if (Platform.OS === 'web') {
        return localStorage.getItem(key);
    } else {
        return SecureStore.getItemAsync(key);
    }
}

async function saveToStorage(key, value) {
    if (Platform.OS === 'web') {
        if (value === null) {
            localStorage.removeItem(key);
        } else {
            localStorage.setItem(key, value);
        }
    } else {
        if (value === null) {
            await SecureStore.deleteItemAsync(key);
        } else {
            await SecureStore.setItemAsync(key, value);
        }
    }
}


// 1. Create the base axios instance
export const api = axios.create({
    baseURL: apiUrl, 
    headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
    },
});



/**
 * Helper function to retrieve the token from the correct storage medium.
 * Checks for the 'window' object to determine if running on web.
 */
const getAuthToken = async () => {
    // 🔑 CROSS-PLATFORM CHECK: If 'window' exists, we are on the web (or web emulator)
    return getFromStorage('userToken');
}


// 2. THE FIX: REQUEST INTERCEPTOR
// This runs BEFORE every request, ensuring the latest token is attached.
api.interceptors.request.use(
    async (config) => {
        // Retrieve the token using the cross-platform function
        const token = await getAuthToken();
        
        // If a token exists, set the Authorization header
        if (token) {
            // GUARANTEE CORRECT FORMAT: Bearer <full_token_string>
            config.headers.Authorization = `Bearer ${token}`;
        }
        
        // Return the updated configuration
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);


// 3. API Functions (updated to use the 'api' instance)

// User registration
export const registerUser = (userData) => {
    return api.post('/register', userData); 
};

// Login Logic
export const loginUser = (credentials) => {
    return api.post('/login', credentials);
};

// Login Logic
export const logoutUser = () => {
    return api.post('/logout');
};

// Fetch home data (protected)
export const fetchHomeData = () => {
    return api.get('/user/dashboard');
};

// Fetch posts (protected)
export const fetchPosts = () => api.get('/posts');

export const fetchLenderPortfolio = () => {
    // This assumes your backend has an endpoint for the lender's investment summary and list.
    return api.get('/lender/portfolio').then(response => response.data); 
};
export const fetchBorrowerPortfolio = () => {
    // This assumes your backend has an endpoint for the borrower's loan summary and list.
    return api.get('/borrower/portfolio').then(response => response.data); 
};
/**
 * 🔑 NEW FUNCTION: Fetches all loans available for funding (Lender Market).
 * Endpoint: GET /api/market/loans/open
 * @returns {Promise<any>} An array of open loan opportunities.
 */
export const fetchOpenLoans = async (page = 1, search = '') => {
    // 🔑 Key Change: Build the query string with both page and search
    let url = `market/loans/open?page=${page}`;
    if (search) {
        // You'll need to encode the search term if it contains special characters
        url += `&search=${encodeURIComponent(search)}`; 
    }
    
    try {
        const response = await api.get(url);
        return response.data;
    } catch (error) {
        // ...
    }
};

/**
 * Fetch details for a single loan/investment (Used by Loan Detail Screen).
 * Endpoint: GET /api/loans/{id}
 * @param {string | number} loanId The ID of the loan to fetch.
 * @returns {Promise<any>} The loan detail data.
 */
export const fetchMarketLoanDetails = async (loanId) => {
    try {
        const response = await api.get(`/loans/${loanId}`);
        console.log(response.data);
        return response.data;
    } catch (error) {
        throw error; 
    }
};

export const applyForLoan = (loanData) => {
    const formData = new FormData();
    
    // Append text fields
    formData.append('amount_requested', loanData.amount_requested);
    formData.append('term_months', loanData.term_months);
    formData.append('purpose', loanData.purpose);

    // Append file fields using URI
    if (loanData.id_document_uri) {
        formData.append('id_document', {
            uri: loanData.id_document_uri,
            type: 'application/pdf', // Or dynamically determined
            name: 'id_document.pdf', // Or use the actual name from the document picker
        });
    }
    // ... repeat for income_document_uri

    // Ensure headers are set for multipart/form-data
    return api.post('/loans', formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
    });
};
/**
 * Fetch details for a single loan/investment (Used by Loan Detail Screen).
 * Endpoint: GET /api/loans/{id}
 * @param {string | number} investmentId The ID of the investment to fetch.
 * @returns {Promise<any>} The investment detail data.
 */
export const fetchInvestmentDetails = async (investmentId) => {
    try {
        const response = await api.get(`/investment/${investmentId}`);
        return response.data;
    } catch (error) {
        throw error; 
    }
};



/**
 * Sends the withdrawal request details to the API backend.
 * This maps closely to the previous logic but uses axios.
 * Assumes the API endpoint for transactions is '/transactions/withdrawal'.
 * * @param {WithdrawalPayload} payload The structured withdrawal data.
 * @returns {Promise<{ success: boolean; message: string; reference_id?: string }>} API response.
 */
export const sendWithdrawalRequest = async (payload: WithdrawalPayload) => {
    try {
        // Log the outgoing payload (for debugging)
        console.log('Sending Withdrawal Payload:', payload);

        // Assuming a dedicated endpoint for withdrawals is used (e.g., POST /transactions/withdrawal)
        const response = await api.post('/transactions/withdrawal', {
            // Map payload fields to Laravel Transaction/Request structure
            amount: payload.amount,
            user_id: payload.user_id,
            transaction_type: payload.method, // Use a generic name for the transaction type column
            withdrawal_details: payload.details, // Send detailed JSON object
        });

        // Assuming your backend returns a successful 200/201 status and structured data
        return {
            success: true,
            message: response.data.message || `Withdrawal of MWK ${payload.amount.toFixed(2)} successful.`,
            reference_id: response.data.reference_id,
        };
    } catch (error) {
        let errorMessage = 'An unexpected network error occurred.';
        let detailMessage = 'Please check your internet connection.';

        if (axios.isAxiosError(error) && error.response) {
            // API responded with an error status (4xx or 5xx)
            errorMessage = error.response.data.message || 'Withdrawal validation failed.';
            detailMessage = error.response.data.errors ? JSON.stringify(error.response.data.errors) : errorMessage;
        }

        console.error('API Error: Withdrawal Failed', detailMessage);
        
        return {
            success: false,
            message: errorMessage,
        };
    }
};

export const getMobileMoneyProviders = () => {
 return api.get('/transactions/mobile-money/providers');
};
export const getBanks = () => {
 return api.get('/transactions/banks');
};

export const getKycStatus = () => {
 return api.get('/kyc/status');
};

export const getWithdrawalHistory = async() => {
    const response= await api.get('/withdrawal/history');
    return response.data;
};
export const submitInvestment= async(data) => {
    const response= await api.post('/transaction/invest', data);
    return response.data;
};
/**
 * Validates a potential guarantor's email against registered users.
 * Endpoint: POST /api/guarantor/check
 * * NOTE: The client-side interface is defined in apply.tsx.
 * We map Laravel's keys (exists, guarantor_name) to the client's expectation (success, name).
 * * @param {string} email - The email address of the potential guarantor.
 * @returns {Promise<GuarantorCheckResponse>}
 */
export const checkGuarantor = async (email) => {
    try {
        const response = await api.post('/guarantor/check', {
            guarantor_email: email,
        });

        // Backend returns 200 OK for a successful check (guarantor exists)
        // Response data format: { exists: true, guarantor_id: 1, guarantor_name: "Name" }
        return {
            success: response.data.exists, // True
            guarantor_id: response.data.guarantor_id,
            name: response.data.guarantor_name,
            message: `${response.data.guarantor_name} is a registered user.`,
        };

    } catch (error) {
        if (axios.isAxiosError(error) && error.response) {
            const apiResponse = error.response;
            
            // Check for the specific 404 response when user is not found
            if (apiResponse.status === 404 && apiResponse.data.exists === false) {
                return {
                    success: false,
                    message: apiResponse.data.message || 'Guarantor user not found.',
                };
            }
            
            // Handle validation error (e.g., 422 Unprocessable Entity)
            if (apiResponse.status === 422) {
                let validationMessage = 'Invalid email format or required field missing.';
                if (apiResponse.data.errors && apiResponse.data.errors.guarantor_email) {
                    validationMessage = apiResponse.data.errors.guarantor_email[0]; // Get the first error message
                }
                return {
                    success: false,
                    message: validationMessage,
                };
            }

            // Handle other API errors
            return {
                success: false,
                message: apiResponse.data.message || `API Error: Status ${apiResponse.status}.`,
            };
        }

        // Handle network/unknown errors
        return {
            success: false,
            message: 'Network Error: Could not reach the server.',
        };
    }
};

/**
 * Submits a new loan application including documents via FormData.
 * Endpoint: POST /api/loans/apply
 * * @param {FormData} payload - Loan application data including files.
 * @returns {Promise<{success: boolean, message: string}>}
 */
export const applyLoan = async (payload) => {
    // console.log("Submitting payload via fetch:", payload);
    try {
        const token = await getAuthToken();
        console.log(payload);
        const response = await fetch(apiUrl + 'loans/apply', {
            method: 'POST',
            headers: {
                // IMPORTANT: DO NOT set 'Content-Type': 'multipart/form-data' manually.
                // Fetch handles this automatically and correctly with the boundary string
                // when the body is a FormData object.
                'Authorization': `Bearer ${token}`,
                //'Accept': 'application/json', // Always accept JSON responses
                //'Content-Type': 'multipart/form-data',
            },
            body: payload, // The FormData object
        });

        // Attempt to parse the response body as JSON (even for errors)
        let data = {};
        try {
            // Clone the response so we can read the body (which can only be read once)
            const clonedResponse = response.clone();
            data = await clonedResponse.json();
        } catch (e) {
            // This happens if the server returns non-JSON (like a 413 "Payload Too Large" plain text error)
            // We can ignore this error here and rely on the status check below.
            // For status 413, the JSON parsing will fail, and we handle the specific status code.
        }

        if (!response.ok) {
            // Handle HTTP error statuses (4xx, 5xx)
            let errorMessage = data.message || `Server Error: Status ${response.status}.`;

            if (response.status === 422 && data.errors) {
                // Laravel Validation Error (422 Unprocessable Entity)
                const errors = data.errors;
                const firstErrorKey = Object.keys(errors)[0];
                if (firstErrorKey) {
                    errorMessage = errors[firstErrorKey][0];
                }
            } else if (response.status === 413) {
                // Payload Too Large
                errorMessage = 'The uploaded files are too large. Please reduce the size (max 2MB per file) and try again.';
            } else if (response.status === 401 || response.status === 403) {
                 errorMessage = 'Authentication error. Please log in again.';
            }

            // Throw a structured error to be caught below
            throw new Error(errorMessage);
        }

        // Success case (2xx status)
        return {
            success: true,
            // Assuming your successful Laravel response returns 'loan_id'
            loan_id: data.loan_id || data.id, 
            message: data.message || 'Loan application submitted successfully.',
        };

    } catch (error) {
        // Handle network errors (e.g., server unreachable) or the error thrown above
        console.error('API applyLoan Error:', error.message);
        
        return {
            success: false,
            message: error.message || 'Network Error: Failed to submit application.',
        };
    }
};
export const submitKYC = async (payload) => {
    // console.log("Submitting payload via fetch:", payload);

    try {
        const token = await getAuthToken();
        console.log(payload);
        const response = await fetch(apiUrl + 'kyc/submit', {
            method: 'POST',
            headers: {
                // IMPORTANT: DO NOT set 'Content-Type': 'multipart/form-data' manually.
                // Fetch handles this automatically and correctly with the boundary string
                // when the body is a FormData object.
                'Authorization': `Bearer ${token}`,
                //'Accept': 'application/json', // Always accept JSON responses
                //'Content-Type': 'multipart/form-data',
            },
            body: payload, // The FormData object
        });
        console.log(response);
        // Attempt to parse the response body as JSON (even for errors)
        let data = {};
        try {
            // Clone the response so we can read the body (which can only be read once)
            const clonedResponse = response.clone();
            data = await clonedResponse.json();
        } catch (e) {
            // This happens if the server returns non-JSON (like a 413 "Payload Too Large" plain text error)
            // We can ignore this error here and rely on the status check below.
            // For status 413, the JSON parsing will fail, and we handle the specific status code.
        }

        if (!response.ok) {
            // Handle HTTP error statuses (4xx, 5xx)
            let errorMessage = data.message || `Server Error: Status ${response.status}.`;

            if (response.status === 422 && data.errors) {
                // Laravel Validation Error (422 Unprocessable Entity)
                const errors = data.errors;
                const firstErrorKey = Object.keys(errors)[0];
                if (firstErrorKey) {
                    errorMessage = errors[firstErrorKey][0];
                }
            } else if (response.status === 413) {
                // Payload Too Large
                errorMessage = 'The uploaded files are too large. Please reduce the size (max 2MB per file) and try again.';
            } else if (response.status === 401 || response.status === 403) {
                 errorMessage = 'Authentication error. Please log in again.';
            }

            // Throw a structured error to be caught below
            throw new Error(errorMessage);
        }

        // Success case (2xx status)
        return {
            success: true,
            message: data.message || 'KYC submitted successfully.',
        };

    } catch (error) {
        // Handle network errors (e.g., server unreachable) or the error thrown above
        console.error('API submitKYC Error:', error.message);
        
        return {
            success: false,
            message: error.message || 'Network Error: Failed to submit KYC.',
        };
    }
};
export default api;