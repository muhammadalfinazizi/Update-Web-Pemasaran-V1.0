/**
 * database.js — MUSICA JAYA ELEKTRONIK
 * Database manager menggunakan IndexedDB
 * Menyimpan: akun pengguna, sesi login, riwayat pembelian
 */

const DB_NAME = 'MusicaJayaDB';
const DB_VERSION = 2;

let db = null;

function initDB() {
    return new Promise((resolve, reject) => {
        if (db) { resolve(db); return; }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = function (e) {
            const database = e.target.result;

            // Store: users
            if (!database.objectStoreNames.contains('users')) {
                const userStore = database.createObjectStore('users', { keyPath: 'email' });
                userStore.createIndex('email', 'email', { unique: true });
            }

            // Store: orders (riwayat pembelian)
            if (!database.objectStoreNames.contains('orders')) {
                const orderStore = database.createObjectStore('orders', { keyPath: 'orderId', autoIncrement: true });
                orderStore.createIndex('userEmail', 'userEmail', { unique: false });
                orderStore.createIndex('createdAt', 'createdAt', { unique: false });
            }

            if (!database.objectStoreNames.contains('loginHistory')) {
                const loginStore = database.createObjectStore('loginHistory', { keyPath: 'id', autoIncrement: true });
                loginStore.createIndex('userEmail', 'userEmail', { unique: false });
                loginStore.createIndex('createdAt', 'createdAt', { unique: false });
            }

            // Store: sessions
            if (!database.objectStoreNames.contains('sessions')) {
                database.createObjectStore('sessions', { keyPath: 'key' });
            }
        };

        request.onsuccess = function (e) {
            db = e.target.result;
            resolve(db);
        };

        request.onerror = function (e) {
            reject(e.target.error);
        };
    });
}

// ─── USER MANAGEMENT ──────────────────────────────────

async function registerUser(userData) {
    await initDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction('users', 'readwrite');
        const store = tx.objectStore('users');

        const user = {
            email: userData.email.toLowerCase().trim(),
            nama: userData.nama.trim(),
            telepon: userData.telepon.trim(),
            password: userData.password,
            avatar: userData.nama.trim().charAt(0).toUpperCase(),
            createdAt: new Date().toISOString()
        };

        const req = store.add(user);
        req.onsuccess = () => resolve({ success: true, user });
        req.onerror = () => reject({ success: false, message: 'Email sudah terdaftar.' });
    });
}

async function loginUser(email, password) {
    await initDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction('users', 'readonly');
        const store = tx.objectStore('users');
        const req = store.get(email.toLowerCase().trim());

        req.onsuccess = function () {
            const user = req.result;
            if (!user) {
                reject({ success: false, message: 'Email tidak ditemukan.' });
            } else if (user.password !== password) {
                reject({ success: false, message: 'Password salah.' });
            } else {
                resolve({ success: true, user });
            }
        };

        req.onerror = () => reject({ success: false, message: 'Terjadi kesalahan.' });
    });
}

async function getUserByEmail(email) {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('users', 'readonly');
        const store = tx.objectStore('users');
        const req = store.get(email.toLowerCase().trim());
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
    });
}

// ─── SESSION MANAGEMENT ───────────────────────────────

async function saveSession(user) {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('sessions', 'readwrite');
        const store = tx.objectStore('sessions');
        store.put({ key: 'currentUser', email: user.email, nama: user.nama, avatar: user.avatar });
        tx.oncomplete = () => resolve();
    });
}

async function getSession() {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('sessions', 'readonly');
        const store = tx.objectStore('sessions');
        const req = store.get('currentUser');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
    });
}

async function clearSession() {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('sessions', 'readwrite');
        const store = tx.objectStore('sessions');
        store.delete('currentUser');
        tx.oncomplete = () => resolve();
    });
}

// ─── ORDER MANAGEMENT ────────────────────────────────

async function saveOrder(orderData) {
    await initDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction('orders', 'readwrite');
        const store = tx.objectStore('orders');

        const order = {
            userEmail: orderData.userEmail,
            items: orderData.items,           // [{id, name, price, quantity}]
            totalPrice: orderData.totalPrice,
            paymentMethod: orderData.paymentMethod,
            namaPembeli: orderData.namaPembeli,
            telepon: orderData.telepon,
            createdAt: new Date().toISOString(),
            status: 'Diproses'
        };

        const req = store.add(order);
        req.onsuccess = () => resolve({ success: true, orderId: req.result });
        req.onerror = () => reject({ success: false });
    });
}

async function getOrdersByUser(email) {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('orders', 'readonly');
        const store = tx.objectStore('orders');
        const index = store.index('userEmail');
        const req = index.getAll(email.toLowerCase().trim());

        req.onsuccess = () => {
            const orders = req.result || [];
            orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            resolve(orders);
        };
        req.onerror = () => resolve([]);
    });
}

async function recordUserLogin(email, nama) {
    await initDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction('loginHistory', 'readwrite');
        const store = tx.objectStore('loginHistory');
        const login = {
            userEmail: email.toLowerCase().trim(),
            nama: nama || '',
            action: 'login',
            createdAt: new Date().toISOString()
        };
        const req = store.add(login);
        req.onsuccess = () => resolve({ success: true, login });
        req.onerror = () => reject({ success: false });
    });
}

async function getLoginHistoryByUser(email) {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('loginHistory', 'readonly');
        const store = tx.objectStore('loginHistory');
        const index = store.index('userEmail');
        const req = index.getAll(email.toLowerCase().trim());

        req.onsuccess = () => {
            const history = req.result || [];
            history.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            resolve(history);
        };
        req.onerror = () => resolve([]);
    });
}

async function getAllLoginHistory() {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('loginHistory', 'readonly');
        const store = tx.objectStore('loginHistory');
        const req = store.getAll();

        req.onsuccess = () => {
            const history = req.result || [];
            history.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            resolve(history);
        };
        req.onerror = () => resolve([]);
    });
}

async function getLastLoginByUser(email) {
    const history = await getLoginHistoryByUser(email);
    return history.length ? history[0] : null;
}

// ─── ADMIN FUNCTIONS ─────────────────────────────────

const ADMIN_KEY = 'mj_admin_session';
const DEFAULT_ADMIN_PASSWORD = 'AdminOnly#user01';

function adminLogin(password) {
    // Password admin — ganti sesuai keinginan di file js/database.js
    if (password === DEFAULT_ADMIN_PASSWORD) {
        sessionStorage.setItem(ADMIN_KEY, '1');
        return true;
    }
    return false;
}

function adminLogout() {
    sessionStorage.removeItem(ADMIN_KEY);
}

function isAdminLoggedIn() {
    return sessionStorage.getItem(ADMIN_KEY) === '1';
}

async function getAllUsers() {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('users', 'readonly');
        const store = tx.objectStore('users');
        const req = store.getAll();
        req.onsuccess = () => {
            const users = req.result || [];
            users.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            resolve(users);
        };
        req.onerror = () => resolve([]);
    });
}

async function getAllOrders() {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('orders', 'readonly');
        const store = tx.objectStore('orders');
        const req = store.getAll();
        req.onsuccess = () => {
            const orders = req.result || [];
            orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            resolve(orders);
        };
        req.onerror = () => resolve([]);
    });
}

async function updateOrderStatus(orderId, newStatus) {
    await initDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction('orders', 'readwrite');
        const store = tx.objectStore('orders');
        const req = store.get(orderId);
        req.onsuccess = () => {
            const order = req.result;
            if (!order) { reject('Order tidak ditemukan'); return; }
            order.status = newStatus;
            store.put(order);
            tx.oncomplete = () => resolve(true);
        };
        req.onerror = () => reject('Gagal update');
    });
}

async function deleteOrder(orderId) {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('orders', 'readwrite');
        const store = tx.objectStore('orders');
        store.delete(orderId);
        tx.oncomplete = () => resolve(true);
    });
}

async function deleteUser(email) {
    await initDB();
    return new Promise((resolve) => {
        const tx = db.transaction('users', 'readwrite');
        const store = tx.objectStore('users');
        store.delete(email.toLowerCase().trim());
        tx.oncomplete = () => resolve(true);
    });
}

async function getAdminStats() {
    const [users, orders] = await Promise.all([getAllUsers(), getAllOrders()]);
    const totalRevenue = orders.reduce((s, o) => s + (o.totalPrice || 0), 0);
    const statusCount = orders.reduce((acc, o) => {
        acc[o.status] = (acc[o.status] || 0) + 1;
        return acc;
    }, {});
    return { totalUsers: users.length, totalOrders: orders.length, totalRevenue, statusCount };
}

// ─── UTILS ───────────────────────────────────────────

function formatRupiah(amount) {
    return 'Rp ' + Number(amount).toLocaleString('id-ID');
}

function formatDate(isoString) {
    const d = new Date(isoString);
    return d.toLocaleDateString('id-ID', {
        day: '2-digit', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}
