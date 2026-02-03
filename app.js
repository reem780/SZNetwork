/**
 * MAIN APP & STORE LOGIC
 * Routes execution based on current filename (index.html vs admin.html).
 */

// --- 1. STORE (Data Layer) ---

window.Store = {
    defaults: {
        users: [
            { "id": 1, "username": "root", "password": "1234", "role": "admin" }
        ],
        plans: [
            { "id": 1, "name": "Bronze", "speed": "10 Mbps", "price": 15.00, "currency": "USD", "description": "Basic home internet", "is_active": 1 },
            { "id": 2, "name": "Silver", "speed": "20 Mbps", "price": 25.00, "currency": "USD", "description": "Good for streaming", "is_active": 1 },
            { "id": 3, "name": "Gold", "speed": "50 Mbps", "price": 40.00, "currency": "USD", "description": "High speed for gaming", "is_active": 1 }
        ],
        customers: [],
        payments: [],
        expenses: []
    },

    db: null,

    async init() {
        const local = localStorage.getItem('sznet_data');
        if (local) {
            try {
                this.db = JSON.parse(local);
                // Ensure array integrity
                if(!this.db.customers) this.db.customers = [];
                if(!this.db.payments) this.db.payments = [];
                if(!this.db.expenses) this.db.expenses = [];
                if(!this.db.plans) this.db.plans = this.defaults.plans;
                console.log('Loaded data from LocalStorage');
            } catch(e) {
                console.error("Data corrupted, resetting.");
                this.db = JSON.parse(JSON.stringify(this.defaults));
                this.save();
            }
        } else {
            console.log('Initializing with default seed data');
            this.db = JSON.parse(JSON.stringify(this.defaults));
            this.save();
        }
    },

    save() {
        localStorage.setItem('sznet_data', JSON.stringify(this.db));
    },

    login(username, password) {
        return (username === 'root' && password === '1234');
    },

    getDashboardStats() {
        if (!this.db) return { totalCustomers: 0, activeSubscriptions: 0, monthlyRevenue: 0, unpaidAmount: 0, revenueByPlan: [] };

        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        const totalCustomers = this.db.customers.length;
        const activeSubscriptions = this.db.customers.filter(c =>
            !c.is_frozen && new Date(c.subscription_end) > now
        ).length;

        const expectedRevenue = this.db.customers.reduce((sum, c) => {
            if (c.is_frozen) return sum;
            const plan = this.db.plans.find(p => p.id === c.plan_id);
            return sum + (c.custom_price || (plan ? plan.price : 0));
        }, 0);

        const collectedRevenue = this.db.payments
            .filter(p => {
                const d = new Date(p.payment_date);
                return p.status === 'paid' && d.getMonth() === currentMonth && d.getFullYear() === currentYear;
            })
            .reduce((sum, p) => sum + p.amount, 0);

        const unpaidAmount = Math.max(0, expectedRevenue - collectedRevenue);

        const planRevMap = {};
        this.db.customers.forEach(c => {
            const plan = this.db.plans.find(p => p.id === c.plan_id);
            if (plan) {
                const amount = c.custom_price || plan.price;
                if (!planRevMap[plan.name]) planRevMap[plan.name] = 0;
                planRevMap[plan.name] += amount;
            }
        });

        const revenueByPlan = Object.keys(planRevMap).map(name => ({ name, total: planRevMap[name] }));

        return { totalCustomers, activeSubscriptions, monthlyRevenue: expectedRevenue, unpaidAmount, revenueByPlan };
    },

    getCustomers() {
        if (!this.db) return [];
        return this.db.customers.map(c => {
            const plan = this.db.plans.find(p => p.id === c.plan_id);
            return {
                ...c,
                plan_name: plan ? plan.name : 'Unknown',
                plan_price: plan ? plan.price : 0
            };
        }).sort((a, b) => b.id - a.id);
    },

    addCustomer(customer) {
        const newId = (this.db.customers.length > 0 ? Math.max(...this.db.customers.map(c => c.id)) : 0) + 1;
        if (!customer.subscription_end) {
            const d = new Date(); d.setMonth(d.getMonth() + 1);
            customer.subscription_end = d.toISOString();
        }
        if (!customer.installation_date) customer.installation_date = new Date().toISOString();
        this.db.customers.push({ id: newId, ...customer });
        this.save();
    },

    updateCustomer(id, data) {
        const idx = this.db.customers.findIndex(c => c.id === id);
        if (idx !== -1) {
            this.db.customers[idx] = { ...this.db.customers[idx], ...data };
            this.save();
        }
    },

    getPlans() { return this.db ? this.db.plans : []; },

    addPlan(plan) {
        const newId = (this.db.plans.length > 0 ? Math.max(...this.db.plans.map(p => p.id)) : 0) + 1;
        this.db.plans.push({ id: newId, ...plan, is_active: 1, currency: 'USD' });
        this.save();
    },

    deletePlan(id) {
        this.db.plans = this.db.plans.filter(p => p.id !== id);
        this.save();
    },

    getBillingStatus(month, year) {
        if (!this.db) return [];
        const paymentsInMonth = this.db.payments.filter(p => {
            const d = new Date(p.payment_date);
            return d.getFullYear() === parseInt(year) && d.getMonth() + 1 === parseInt(month);
        });
        return this.getCustomers().map(c => {
            const payment = paymentsInMonth.find(p => p.customer_id === c.id);
            const amount = c.custom_price || c.plan_price || 0;
            return {
                ...c,
                amount,
                is_paid: !!payment,
                payment_date: payment ? payment.payment_date : null
            };
        });
    },

    togglePayment(customerId, amount, date) {
        const reqDate = new Date(date);
        const existingIdx = this.db.payments.findIndex(p => {
            const pDate = new Date(p.payment_date);
            return p.customer_id === customerId && pDate.getMonth() === reqDate.getMonth() && pDate.getFullYear() === reqDate.getFullYear();
        });
        if (existingIdx !== -1) {
            this.db.payments.splice(existingIdx, 1);
        } else {
            const newId = Date.now();
            this.db.payments.push({ id: newId, customer_id: customerId, amount: amount, currency: 'USD', status: 'paid', payment_date: date });
        }
        this.save();
    },

    getExpenses() { return this.db ? this.db.expenses.sort((a,b) => new Date(b.date) - new Date(a.date)) : []; },

    addExpense(expense) {
        const newId = Date.now();
        this.db.expenses.push({ id: newId, ...expense });
        this.save();
    },

    deleteExpense(id) {
        this.db.expenses = this.db.expenses.filter(e => e.id !== id);
        this.save();
    },

    exportData() {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.db));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "sznet_backup.json");
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    }
};

// --- 2. UI LOGIC & ROUTING ---

let currentCurrency = 'USD';
let exchangeRate = 89500;
let map = null;
let marker = null;
let currentLoc = { lat: 33.8938, lng: 35.5018 };
let renewTargetId = null;
let chartInstance = null;

// --- GLOBAL LOGIN HANDLER ---
window.handleLogin = function() {
    console.log("Login clicked");
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    // Check if username is "root" and password is "1234"
    if (username === 'root' && password === '1234') {
        // Set login flag in localStorage
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('username', username);
        localStorage.setItem('loginTime', new Date().toISOString());

        // Redirect to admin page
        window.location.href = 'admin.html';
    } else {
        // Show error message
        const err = document.getElementById('login-error');
        err.innerText = "Invalid Username or Password";
        err.classList.remove('hidden');

        // Add shake animation for error feedback
        const form = document.getElementById('login-form');
        if (form) {
            form.classList.add('animate-shake');
            setTimeout(() => {
                form.classList.remove('animate-shake');
            }, 500);
        }
    }
};

// Allow form submission with Enter key in login page
document.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
        const activeElement = document.activeElement;
        if (activeElement && (activeElement.id === 'username' || activeElement.id === 'password')) {
            window.handleLogin();
        }
    }
});

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Initialize Store
    if (window.Store) {
        await window.Store.init();
    }

    // 2. Identify Current Page
    const path = window.location.pathname;
    const isAdminPage = path.includes('admin.html');
    const isLoginPage = path.includes('index.html') || path.endsWith('/');

    // 3. Check authentication for admin page
    if (isAdminPage) {
        // Strict auth check for admin page
        const isLoggedIn = localStorage.getItem('isLoggedIn');
        const loginTime = localStorage.getItem('loginTime');

        // If not logged in, redirect to login page
        if (isLoggedIn !== 'true') {
            window.location.href = 'index.html';
            return;
        }

        // Optional: Check session timeout (8 hours)
        if (loginTime) {
            const loginDate = new Date(loginTime);
            const currentDate = new Date();
            const hoursDiff = (currentDate - loginDate) / (1000 * 60 * 60);

            if (hoursDiff > 8) {
                localStorage.removeItem('isLoggedIn');
                localStorage.removeItem('username');
                localStorage.removeItem('loginTime');
                window.location.href = 'index.html';
                return;
            }
        }

        // Initialize dashboard if authenticated
        initDashboard();
    }

    // 4. If on login page and already logged in, redirect to admin
    if (isLoginPage && localStorage.getItem('isLoggedIn') === 'true') {
        window.location.href = 'admin.html';
    }
});

// --- ADMIN PAGE INITIALIZATION ---

function initDashboard() {
    // Init Date Input
    const elDate = document.getElementById('billing-date');
    if(elDate) {
        const now = new Date();
        elDate.value = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    }

    // Init Icons
    if(window.lucide) window.lucide.createIcons();

    // Fetch Exchange Rates
    fetch('https://api.exchangerate-api.com/v4/latest/USD')
        .then(res => res.json())
        .then(data => {
            if(data.rates && data.rates.LBP) exchangeRate = data.rates.LBP;
            renderHeader();
        })
        .catch(error => {
            console.error('Failed to fetch exchange rates:', error);
            renderHeader();
        });

    // Initial Render
    renderHeader();
    nav('dashboard');

    // Calculate and display expense total
    updateExpenseTotal();
}

window.logout = function() {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('username');
    localStorage.removeItem('loginTime');
    window.location.href = 'index.html';
};

window.nav = function(viewId) {
    // Hide all views
    document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));

    // Show selected view
    const selected = document.getElementById(`view-${viewId}`);
    if (selected) selected.classList.remove('hidden');

    // Update nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('bg-blue-600', 'text-white');
        btn.classList.add('text-slate-400');
    });

    const navBtn = document.getElementById(`nav-${viewId}`);
    if (navBtn) {
        navBtn.classList.remove('text-slate-400');
        navBtn.classList.add('bg-blue-600', 'text-white');
    }

    // Render the view content
    if(viewId === 'dashboard') renderDashboard();
    if(viewId === 'customers') renderCustomers();
    if(viewId === 'plans') renderPlans();
    if(viewId === 'billing') renderBilling();
    if(viewId === 'expenses') renderExpenses();
    if(viewId === 'settings') {
        // Settings view doesn't need special rendering
    }
};

window.toggleCurrency = function() {
    currentCurrency = currentCurrency === 'USD' ? 'LBP' : 'USD';
    renderHeader();

    // Refresh current view with new currency
    const activeView = document.querySelector('.view-section:not(.hidden)');
    if (activeView) {
        const viewId = activeView.id.replace('view-', '');
        if(viewId === 'dashboard') renderDashboard();
        if(viewId === 'customers') renderCustomers();
        if(viewId === 'plans') renderPlans();
        if(viewId === 'billing') renderBilling();
        if(viewId === 'expenses') renderExpenses();
    }
};

window.toggleSidebar = function() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('hidden');
    }
};

window.toggleLang = function() {
    // Language toggle placeholder
    showToast('Language switching is not yet implemented', 'error');
};

function formatPrice(amount) {
    if (currentCurrency === 'USD') return `$${parseFloat(amount).toFixed(2)}`;
    return `${(amount * exchangeRate).toLocaleString()} LBP`;
}

function renderHeader() {
    const elRate = document.getElementById('rate-display');
    const elBtn = document.getElementById('currency-btn');
    const elBtnMobile = document.getElementById('currency-btn-mobile');
    if(elRate) elRate.innerText = `1 USD = ${exchangeRate.toLocaleString()} LBP`;
    if(elBtn) elBtn.innerText = currentCurrency;
    if(elBtnMobile) elBtnMobile.innerText = currentCurrency;
}

function showToast(msg, type='success') {
    const container = document.getElementById('toast-container');
    if (!container) {
        // Create toast container if it doesn't exist
        const newContainer = document.createElement('div');
        newContainer.id = 'toast-container';
        newContainer.className = 'fixed bottom-4 right-4 z-[9999] flex flex-col gap-2';
        document.body.appendChild(newContainer);
        container = newContainer;
    }

    const el = document.createElement('div');
    el.className = `px-4 py-3 rounded shadow-lg text-white mb-2 ${type === 'success' ? 'bg-emerald-600' : 'bg-red-600'}`;
    el.innerHTML = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3000);
}

// --- VIEW RENDERING LOGIC ---

function renderDashboard() {
    const stats = window.Store.getDashboardStats();

    // Update dashboard stats
    const dTotal = document.getElementById('d-total');
    const dActive = document.getElementById('d-active');
    const dRevenue = document.getElementById('d-revenue');
    const dUnpaid = document.getElementById('d-unpaid');

    if (dTotal) dTotal.innerText = stats.totalCustomers;
    if (dActive) dActive.innerText = stats.activeSubscriptions;
    if (dRevenue) dRevenue.innerText = formatPrice(stats.monthlyRevenue);
    if (dUnpaid) dUnpaid.innerText = formatPrice(stats.unpaidAmount);

    // Update system status with dynamic data
    const systemStatusText = document.getElementById('system-status-text');
    if (systemStatusText) {
        systemStatusText.innerText = `System Operational - ${stats.totalCustomers} Customers, ${stats.activeSubscriptions} Active`;
    }

    // Render chart
    const canvas = document.getElementById('revenueChart');
    if (canvas && window.Chart) {
        if (chartInstance) chartInstance.destroy();
        const ctx = canvas.getContext('2d');
        chartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: stats.revenueByPlan.map(i => i.name),
                datasets: [{
                    label: 'Revenue by Plan',
                    data: stats.revenueByPlan.map(i => i.total),
                    backgroundColor: '#3b82f6',
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        ticks: { color: '#94a3b8' },
                        grid: { color: '#334155' },
                        beginAtZero: true
                    },
                    x: {
                        ticks: { color: '#94a3b8' },
                        grid: { display: false }
                    }
                },
                plugins: {
                    legend: {
                        labels: {
                            color: '#94a3b8'
                        }
                    }
                }
            }
        });
    }
}

function renderCustomers() {
    const customers = window.Store.getCustomers();
    const tbody = document.getElementById('customers-table-body');
    if(!tbody) return;
    tbody.innerHTML = '';

    customers.forEach(c => {
        const daysLeft = Math.ceil((new Date(c.subscription_end) - new Date()) / (1000 * 3600 * 24));
        let statusClass = "text-green-400";
        let statusText = `${daysLeft} days`;
        if (c.is_frozen) { statusClass = "text-blue-400"; statusText = "Frozen"; }
        else if (daysLeft < 0) { statusClass = "text-red-400"; statusText = "Expired"; }

        const locationText = c.lat && c.lng ? `${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}` : 'Not set';
        const tr = document.createElement('tr');
        tr.className = "hover:bg-slate-700/50 border-b border-slate-700 transition-colors";
        tr.innerHTML = `
            <td class="p-4"><div class="font-bold text-white">${c.full_name}</div><div class="text-xs text-slate-500">${new Date(c.subscription_end).toLocaleDateString()}</div></td>
            <td class="p-4 text-slate-400 text-sm font-mono">${c.phone}</td>
            <td class="p-4"><span class="bg-blue-900/30 text-blue-300 px-2 py-1 rounded text-xs border border-blue-900/50">${c.plan_name}</span></td>
            <td class="p-4 font-bold text-sm ${statusClass}">${statusText}</td>
            <td class="p-4 text-green-400 font-mono">${formatPrice(c.custom_price || c.plan_price || 0)}</td>
            <td class="p-4 text-slate-400 text-xs">${locationText}</td>
            <td class="p-4 text-right">
                <button onclick="openRenewModal(${c.id})" class="p-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded mr-2" title="Resubscribe"><i data-lucide="refresh-cw" width="16"></i></button>
                <button onclick="toggleFreeze(${c.id})" class="p-2 ${c.is_frozen ? 'bg-orange-600 hover:bg-orange-500' : 'bg-blue-600 hover:bg-blue-500'} text-white rounded mr-2" title="${c.is_frozen ? 'Unfreeze' : 'Freeze'}"><i data-lucide="${c.is_frozen ? 'play' : 'pause'}" width="16"></i></button>
                <button onclick="editCustomer(${c.id})" class="p-2 bg-slate-600 hover:bg-slate-500 text-white rounded" title="View/Edit"><i data-lucide="edit-2" width="16"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
    if(window.lucide) window.lucide.createIcons();
}

window.openCustomerModal = function() {
    const modal = document.getElementById('customer-modal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }

    // Clear form
    document.getElementById('c-id').value = '';
    document.getElementById('c-name').value = '';
    document.getElementById('c-phone').value = '';
    document.getElementById('c-price').value = '';
    document.getElementById('c-notes').value = '';
    document.getElementById('c-install').value = new Date().toISOString().split('T')[0];

    // Set expiry date to 1 month from now
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    document.getElementById('c-end').value = d.toISOString().split('T')[0];
    document.getElementById('c-frozen').checked = false;

    // Populate plan dropdown
    const sel = document.getElementById('c-plan');
    if (sel) {
        sel.innerHTML = '<option value="">Select Plan</option>';
        window.Store.getPlans().forEach(p => {
            if(p.is_active) {
                const option = document.createElement('option');
                option.value = p.id;
                option.textContent = `${p.name} - $${p.price}`;
                option.setAttribute('data-price', p.price);
                sel.appendChild(option);
            }
        });
    }

    // Initialize map
    initMap(33.8938, 35.5018);
};

window.closeModal = function(id) {
    const modal = document.getElementById(id);
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
};

window.autoFillPrice = function() {
    const sel = document.getElementById('c-plan');
    const priceInput = document.getElementById('c-price');
    if (sel && priceInput) {
        const selectedOption = sel.options[sel.selectedIndex];
        const price = selectedOption.getAttribute('data-price');
        if (price) priceInput.value = price;
    }
};

window.editCustomer = function(id) {
    const c = window.Store.getCustomers().find(x => x.id === id);
    if (!c) return;

    openCustomerModal();
    document.getElementById('c-id').value = c.id;
    document.getElementById('c-name').value = c.full_name;
    document.getElementById('c-phone').value = c.phone;
    document.getElementById('c-plan').value = c.plan_id;
    document.getElementById('c-price').value = c.custom_price || c.plan_price;
    document.getElementById('c-install').value = c.installation_date.split('T')[0];
    document.getElementById('c-end').value = c.subscription_end.split('T')[0];
    document.getElementById('c-notes').value = c.notes || '';
    document.getElementById('c-frozen').checked = c.is_frozen;

    if (c.lat && c.lng) {
        initMap(c.lat, c.lng);
    } else {
        initMap(33.8938, 35.5018);
    }
};

function initMap(lat, lng) {
    currentLoc = { lat: parseFloat(lat), lng: parseFloat(lng) };

    // Use setTimeout to ensure DOM is ready
    setTimeout(() => {
        const container = document.getElementById('map-container');
        if(!container) return;

        if (map) {
            map.invalidateSize();
            map.setView([currentLoc.lat, currentLoc.lng], 13);
            if(marker) map.removeLayer(marker);
            marker = L.marker([currentLoc.lat, currentLoc.lng]).addTo(map);
        } else {
            // Initialize map
            map = L.map('map-container').setView([currentLoc.lat, currentLoc.lng], 13);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors'
            }).addTo(map);

            // Add marker
            marker = L.marker([currentLoc.lat, currentLoc.lng]).addTo(map);

            // Add click handler to update location
            map.on('click', (e) => {
                currentLoc = e.latlng;
                if(marker) map.removeLayer(marker);
                marker = L.marker([currentLoc.lat, currentLoc.lng]).addTo(map);
            });
        }
    }, 100);
}

window.saveCustomer = function() {
    const id = document.getElementById('c-id').value;
    const nameInput = document.getElementById('c-name');
    const planInput = document.getElementById('c-plan');

    if (!nameInput || !planInput) return;

    const data = {
        full_name: nameInput.value.trim(),
        phone: document.getElementById('c-phone').value.trim(),
        plan_id: parseInt(planInput.value),
        custom_price: parseFloat(document.getElementById('c-price').value) || null,
        installation_date: document.getElementById('c-install').value,
        subscription_end: document.getElementById('c-end').value,
        is_frozen: document.getElementById('c-frozen').checked,
        notes: document.getElementById('c-notes').value.trim(),
        lat: currentLoc.lat,
        lng: currentLoc.lng
    };

    if (!data.full_name || !data.plan_id) {
        showToast('Name and Plan are required', 'error');
        return;
    }

    if (id) {
        window.Store.updateCustomer(parseInt(id), data);
        showToast('Customer updated successfully');
    } else {
        window.Store.addCustomer(data);
        showToast('Customer created successfully');
    }

    closeModal('customer-modal');
    renderCustomers();
};

window.openRenewModal = function(id) {
    renewTargetId = id;
    const c = window.Store.getCustomers().find(x => x.id === id);
    if (!c) return;

    const renewName = document.getElementById('renew-name');
    if (renewName) renewName.innerText = c.full_name;

    const renewMonths = document.getElementById('renew-months');
    if (renewMonths) renewMonths.value = 1;

    const modal = document.getElementById('renew-modal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.setRenewMonths = function(m) {
    const renewMonths = document.getElementById('renew-months');
    if (renewMonths) renewMonths.value = m;
};

window.submitRenew = function() {
    if (!renewTargetId) return;

    const renewMonths = document.getElementById('renew-months');
    if (!renewMonths) return;

    const months = parseInt(renewMonths.value);
    const c = window.Store.getCustomers().find(x => x.id === renewTargetId);
    if (!c) return;

    let newEnd = new Date(c.subscription_end);
    const now = new Date();
    if (newEnd < now) newEnd = new Date(now);
    newEnd.setMonth(newEnd.getMonth() + months);

    window.Store.updateCustomer(c.id, { subscription_end: newEnd.toISOString(), is_frozen: false });
    showToast(`Subscription extended by ${months} months`);
    closeModal('renew-modal');
    renderCustomers();
};

function renderPlans() {
    const plans = window.Store.getPlans();
    const grid = document.getElementById('plans-grid');
    if(!grid) return;
    grid.innerHTML = '';

    plans.forEach(p => {
        const planDiv = document.createElement('div');
        planDiv.className = "bg-slate-800 p-6 rounded-xl border border-slate-700 relative group overflow-hidden";
        planDiv.innerHTML = `
            <div class="flex justify-between items-start mb-4">
                <div>
                    <h3 class="text-xl font-bold text-white">${p.name}</h3>
                    <p class="text-slate-400 text-sm">${p.speed}</p>
                </div>
                <div class="text-2xl font-mono text-emerald-400 font-bold">${formatPrice(p.price)}</div>
            </div>
            <p class="text-slate-500 text-sm h-12">${p.description || ''}</p>
            <button onclick="deletePlan(${p.id})" class="absolute top-2 right-2 text-slate-600 hover:text-red-400">
                <i data-lucide="trash-2" width="16"></i>
            </button>
        `;
        grid.appendChild(planDiv);
    });

    if(window.lucide) window.lucide.createIcons();
}

window.openPlanModal = function() {
    const modal = document.getElementById('plan-modal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }

    // Clear form
    document.getElementById('p-name').value = '';
    document.getElementById('p-speed').value = '';
    document.getElementById('p-price').value = '';
    document.getElementById('p-desc').value = '';
};

window.savePlan = function() {
    const name = document.getElementById('p-name');
    const price = document.getElementById('p-price');

    if (!name || !price) return;

    const planData = {
        name: name.value.trim(),
        speed: document.getElementById('p-speed').value.trim(),
        price: parseFloat(price.value),
        description: document.getElementById('p-desc').value.trim()
    };

    if(!planData.name || !planData.price) {
        showToast('Plan Name and Price are required', 'error');
        return;
    }

    window.Store.addPlan(planData);
    showToast('Plan added successfully');
    closeModal('plan-modal');
    renderPlans();
};

window.deletePlan = function(id) {
    if(confirm('Are you sure you want to delete this plan?')) {
        window.Store.deletePlan(id);
        renderPlans();
        showToast('Plan deleted');
    }
};

window.renderBilling = function() {
    const dateInput = document.getElementById('billing-date');
    if (!dateInput) return;

    const dateStr = dateInput.value;
    const [year, month] = dateStr.split('-');
    let rows = window.Store.getBillingStatus(month, year);
    const tbody = document.getElementById('billing-table-body');
    const unpaidElement = document.getElementById('billing-unpaid');

    // Populate plan filter
    const planFilter = document.getElementById('billing-filter-plan');
    if (planFilter) {
        const plans = window.Store.getPlans();
        planFilter.innerHTML = '<option value="all">All Plans</option>';
        plans.forEach(p => {
            const option = document.createElement('option');
            option.value = p.id;
            option.textContent = p.name;
            planFilter.appendChild(option);
        });
    }

    // Apply filters
    const statusFilter = document.getElementById('billing-filter-status').value;
    const sortFilter = document.getElementById('billing-filter-sort').value;
    const planFilterValue = document.getElementById('billing-filter-plan').value;

    if (statusFilter === 'paid') {
        rows = rows.filter(r => r.is_paid);
    } else if (statusFilter === 'unpaid') {
        rows = rows.filter(r => !r.is_paid);
    }

    if (planFilterValue !== 'all') {
        rows = rows.filter(r => r.plan_id === parseInt(planFilterValue));
    }

    // Sort
    if (sortFilter === 'name') {
        rows.sort((a, b) => a.full_name.localeCompare(b.full_name));
    } else if (sortFilter === 'status') {
        rows.sort((a, b) => {
            if (a.is_paid === b.is_paid) return a.full_name.localeCompare(b.full_name);
            return a.is_paid ? 1 : -1;
        });
    }

    if(!tbody) return;
    tbody.innerHTML = '';

    let unpaidTotal = 0;
    rows.forEach(r => {
        if (!r.is_paid) unpaidTotal += r.amount;
        const tr = document.createElement('tr');
        tr.className = "hover:bg-slate-700/50 border-b border-slate-700";
        tr.innerHTML = `
            <td class="p-4">
                <div class="font-medium text-white">${r.full_name}</div>
                <div class="text-xs text-slate-500">${r.plan_name}</div>
            </td>
            <td class="p-4 font-mono text-emerald-400">${formatPrice(r.amount)}</td>
            <td class="p-4 text-center">
                <span class="px-2 py-1 rounded text-xs font-bold uppercase ${r.is_paid ? 'bg-emerald-900/50 text-emerald-400' : 'bg-red-900/50 text-red-400'}">
                    ${r.is_paid ? 'PAID' : 'UNPAID'}
                </span>
            </td>
            <td class="p-4 text-right">
                <button onclick="togglePayment(${r.id}, ${r.amount}, '${dateStr}-01')"
                        class="px-3 py-1 rounded text-sm transition-colors ${r.is_paid ? 'bg-slate-700 text-slate-300 hover:text-white' : 'bg-blue-600 text-white hover:bg-blue-500'}">
                    ${r.is_paid ? 'Undo' : 'Mark Paid'}
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    if (unpaidElement) unpaidElement.innerText = formatPrice(unpaidTotal);
};

window.togglePayment = function(id, amount, date) {
    window.Store.togglePayment(id, amount, date);
    renderBilling();
};

function updateExpenseTotal() {
    const expenses = window.Store.getExpenses();
    const total = expenses.reduce((sum, e) => sum + e.amount, 0);
    const expenseTotalElement = document.getElementById('expense-total');
    if (expenseTotalElement) {
        expenseTotalElement.textContent = formatPrice(total);
    }
}

function renderExpenses() {
    const list = window.Store.getExpenses();
    const tbody = document.getElementById('expenses-table-body');
    if(!tbody) return;
    tbody.innerHTML = '';

    list.forEach(e => {
        const row = document.createElement('tr');
        row.className = "border-b border-slate-700 hover:bg-slate-700/50";
        row.innerHTML = `
            <td class="p-4 text-sm text-slate-400">${new Date(e.date).toLocaleDateString()}</td>
            <td class="p-4 text-white">${e.title}
                <span class="text-xs text-slate-500 ml-2 bg-slate-800 px-1 rounded">${e.category}</span>
            </td>
            <td class="p-4 text-right font-mono text-red-400">-${formatPrice(e.amount)}</td>
            <td class="p-4 text-right">
                <button onclick="deleteExpense(${e.id})" class="text-slate-500 hover:text-red-400">
                    <i data-lucide="trash-2" width="16"></i>
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });

    if(window.lucide) window.lucide.createIcons();
    updateExpenseTotal();
}

window.openExpenseModal = function() {
    const modal = document.getElementById('expense-modal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }

    // Set default date to today
    const dateInput = document.getElementById('e-date');
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

    // Clear other fields
    document.getElementById('e-title').value = '';
    document.getElementById('e-cat').value = '';
    document.getElementById('e-amount').value = '';
};
// Mobile menu toggle
window.toggleMobileMenu = function() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');

    if (sidebar && overlay) {
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
    }
};

// Close sidebar when clicking overlay
document.addEventListener('DOMContentLoaded', function() {
    const overlay = document.getElementById('sidebar-overlay');
    if (overlay) {
        overlay.addEventListener('click', function() {
            window.toggleMobileMenu();
        });
    }
});
window.saveExpense = function() {
    const title = document.getElementById('e-title');
    const amount = document.getElementById('e-amount');
    
    if (!title || !amount) return;
    
    const expenseData = {
        title: title.value.trim(),
        category: document.getElementById('e-cat').value.trim() || 'Other',
        amount: parseFloat(amount.value),
        date: document.getElementById('e-date').value
    };
    
    if(!expenseData.title || !expenseData.amount || isNaN(expenseData.amount)) {
        showToast('Title and valid Amount are required', 'error');
        return;
    }
    
    window.Store.addExpense(expenseData);
    showToast('Expense added successfully');
    closeModal('expense-modal');
    renderExpenses();
};

window.deleteExpense = function(id) { 
    if(confirm('Are you sure you want to delete this expense?')) { 
        window.Store.deleteExpense(id); 
        renderExpenses();
        showToast('Expense deleted');
    } 
};

window.exportData = function() { 
    window.Store.exportData(); 
    showToast('Data exported successfully');
};

// Initialize icons on page load
if (window.lucide) {
    window.lucide.createIcons();
}

// Add animation styles if not already present
if (!document.getElementById('login-animations')) {
    const style = document.createElement('style');
    style.id = 'login-animations';
    style.textContent = `
        @keyframes shake {
            0%, 100% { transform: translateX(0); }
            10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
            20%, 40%, 60%, 80% { transform: translateX(5px); }
        }
        
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        
        .animate-shake {
            animation: shake 0.5s ease-in-out;
        }
        
        .animate-fade-in-up {
            animation: fadeInUp 0.5s ease-out;
        }
    `;
    document.head.appendChild(style);
}
