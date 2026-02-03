// --- STORE (Data Layer) ---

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
            // Load from seed.json if available
            try {
                const response = await fetch('seed.json');
                if (response.ok) {
                    const seedData = await response.json();
                    this.db = JSON.parse(JSON.stringify(seedData));
                } else {
                    this.db = JSON.parse(JSON.stringify(this.defaults));
                }
            } catch (error) {
                console.error('Failed to load seed.json, using defaults:', error);
                this.db = JSON.parse(JSON.stringify(this.defaults));
            }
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
