/**
 * Centralized API client for UserManagementAPI frontend.
 * Communicates with the Node.js Express backend.
 * Authentication: Access tokens via Authorization: Bearer header.
 * Refresh tokens stored in HttpOnly cookies; browser handles via credentials: 'include'.
 */

const API_BASE = '/api';

function buildOptions(method, body = null) {
    const options = {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    };
    if (body !== null) {
        options.body = JSON.stringify(body);
    }
    return options;
}

/* ---- Auth Endpoints ---- */

/* Register */
export async function register(userData) {
    const res = await fetch(`${API_BASE}/auth/register`, buildOptions('POST', userData));
    return handleResponse(res);
}

/* Login */
export async function login(creds) {
    const res = await fetch(`${API_BASE}/auth/login`, buildOptions('POST', creds));
    return handleResponse(res);
}

/* Logout */
export async function logout() {
    const res = await fetch(`${API_BASE}/auth/logout`, buildOptions('POST'));
    return handleResponse(res);
}

/* LogoutAll */
export async function logoutAll() {
    const res = await fetch(`${API_BASE}/auth/logout-all`, buildOptions('POST'));
    return handleResponse(res);
}

/* Refresh */
export async function refresh() {
    const res = await fetch(`${API_BASE}/auth/refresh`, buildOptions('POST'));
    return handleResponse(res);
}

/* Me */
export async function me() {
    const res = await fetch(`${API_BASE}/auth/me`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(res);
}

/* ChangePassword */
export async function changePassword(data) {
    const res = await fetch(`${API_BASE}/auth/change-password`, buildOptions('POST', data));
    return handleResponse(res);
}

/* ---- User Endpoints ---- */

/* GetAllUsers */
export async function getAllUsers(params = {}) {
    const paramStr = new URLSearchParams(params).toString();
    const url = paramStr ? `${API_BASE}/users?${paramStr}` : `${API_BASE}/users`;
    const res = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(res);
}

/* GetUserById */
export async function getUserById(id) {
    const res = await fetch(`${API_BASE}/users/${id}`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(res);
}

/* CreateUser */
export async function createUser(userData) {
    const res = await fetch(`${API_BASE}/users`, buildOptions('POST', userData));
    return handleResponse(res);
}

/* UpdateUser */
export async function updateUser(id, data) {
    const res = await fetch(`${API_BASE}/users/${id}`, buildOptions('PUT', data));
    return handleResponse(res);
}

/* DeleteUser */
export async function deleteUser(id) {
    const res = await fetch(`${API_BASE}/users/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(res);
}

/* ---- Utility ---- */

/* handleResponse */
function handleResponse(res) {
    return res.text().then(async text => {
        let data;
        try {
            data = JSON.parse(text);
        } catch (e) {
            throw new Error('Invalid response from server');
        }
        if (!res.ok) {
            const msg = data.message || data.errors?.[0]?.msg || 'Request failed';
            throw new Error(msg || `${res.status} ${res.statusText}`);
        }
        return data;
    });
}

/* isAuthenticated */
export async function isAuthenticated() {
    try {
        const res = await fetch(`${API_BASE}/auth/me`, {
            method: 'GET',
            credentials: 'include'
        });
        return res.ok;
    } catch {
        return false;
    }
}
const API_BASE = '/api';

function buildOptions(method, body = null) {
    const options = {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    };
    if (body !== null) {
        options.body = JSON.stringify(body);
    }
    return options;
}

export async function register(userData) {
    const res = await fetch(`${API_BASE}/auth/register`, buildOptions('POST', userData));
    return handleResponse(res);
}
/**
 * Get all users with pagination, search, and sorting.
 * GET /api/users?page=1&limit=20&search=&sortBy=created_at&order=desc
 * @param {{page?, limit?, search?, sortBy?, order?}} params
 * @returns {Promise<object>} Paginated user list
 */
export async function getAllUsers(params = {}) {
    const paramsStr = new URLSearchParams(params).toString();
    const url = paramsStr ? `${API_BASE}/users?${paramsStr}` : `${API_BASE}/users`;
    const res = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(res);
}

/**
/**
 * Parse API response JSON.
 * Handles success/error structures and HTTP status codes.
 * Throws for 4xx/5xx responses with meaningful messages.
 * @param {Response} res
 * @returns {Promise<object>} Parsed JSON body
 * @throws {Error} If response indicates an error
 */
function handleResponse(res) {
    return res.text().then(async text => {
        let data;
        try {
            data = JSON.parse(text);
        } catch (e) {
            throw new Error('Invalid response from server');
        }

        if (!res.ok) {
            const msg = data.message || data.errors?.[0]?.msg || 'Request failed';
            throw new Error(msg || `${res.status} ${res.statusText}`);
        }

        return data;
    });
}

/**
 * Check if the user is authenticated by verifying the presence
 * of the access token cookie/session on the server.
 * @returns {Promise<boolean>}
 */
export async function isAuthenticated() {
    try {
        const res = await fetch(`${API_BASE}/auth/me`, {
            method: 'GET',
            credentials: 'include'
        });
        return res.ok;
    } catch {
        return false;
    }
}
 * Get user by ID.
 * GET /api/users/:id
 * @param {number|string} id
 * @returns {Promise<object>} User details
 */
export async function getUserById(id) {
    const res = await fetch(`${API_BASE}/users/${id}`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(res);
}

/**
 * Create a new user (Admin only).
 * POST /api/users
 * @param {{name: string, email: string, password: string}} userData
 * @returns {Promise<object>} Response from API
 */
export async function createUser(userData) {
    const res = await fetch(`${API_BASE}/users`, buildOptions('POST', userData));
    return handleResponse(res);
}

/**
 * Update a user by ID.
 * PUT /api/users/:id
 * @param {number|string} id
 * @param {{name?: string, email?: string}} data
 * @returns {Promise<object>} Response from API
 */
export async function updateUser(id, data) {
    const res = await fetch(`${API_BASE}/users/${id}`, buildOptions('PUT', data));
    return handleResponse(res);
}

/**
 * Delete a user by ID.
 * DELETE /api/users/:id
 * @param {number|string} id
 * @returns {Promise<object>} Response from API
 */
export async function deleteUser(id) {
    const res = await fetch(`${API_BASE}/users/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(res);
}

export async function login(creds) {
    const res = await fetch(`${API_BASE}/auth/login`, buildOptions('POST', creds));
    return handleResponse(res);
}

export async function logout() {
    const res = await fetch(`${API_BASE}/auth/logout`, buildOptions('POST'));
    return handleResponse(res);
}

export async function logoutAll() {
    const res = await fetch(`${API_BASE}/auth/logout-all`, buildOptions('POST'));
    return handleResponse(res);
}

export async function refresh() {
    const res = await fetch(`${API_BASE}/auth/refresh`, buildOptions('POST'));
    return handleResponse(res);
}

export async function me() {
    const res = await fetch(`${API_BASE}/auth/me`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(res);
}

export async function changePassword(data) {
    const res = await fetch(`${API_BASE}/auth/change-password`, buildOptions('POST', data));
    return handleResponse(res);
}