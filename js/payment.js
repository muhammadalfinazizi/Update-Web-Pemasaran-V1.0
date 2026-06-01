const products = [
    { id: 1, name: 'KIPAS ANGIN LISTRIK', price: 250000 },
    { id: 2, name: 'SPEAKER', price: 2400000 },
    { id: 3, name: 'KOMPOR GAS', price: 350000 },
    { id: 4, name: 'RICE COOKER', price: 125000 },
    { id: 5, name: 'ANTENA TV OUTDOOR', price: 225000 },
    { id: 6, name: 'MESIN CUCI', price: 1500000 },
    { id: 7, name: 'TV POLYTRON', price: 1940000 },
    { id: 8, name: 'PARUTAN KELAPA', price: 270000 },
    { id: 9, name: 'KULKAS POLYTRON BELEZA', price: 3250000 }
];

let orderData = [];

let currentSession = null;

document.addEventListener('DOMContentLoaded', async function () {
    // Require login
    currentSession = await requireLogin();
    if (!currentSession) return;

    await renderAuthHeader({});

    // Auto-fill data from session
    if (currentSession) {
        const user = await getUserByEmail(currentSession.email);
        if (user) {
            const nameEl = document.getElementById('namaPembeli');
            const phoneEl = document.getElementById('nomorTelepon');
            const emailEl = document.getElementById('emailPembeli');
            if (nameEl && !nameEl.value) nameEl.value = user.nama || '';
            if (phoneEl && !phoneEl.value) phoneEl.value = user.telepon || '';
            if (emailEl && !emailEl.value) emailEl.value = user.email || '';
        }
    }

    const urlParams = new URLSearchParams(window.location.search);
    const cartData = urlParams.get('cart');
    const productId = parseInt(urlParams.get('id'));

    if (cartData) {
        orderData = JSON.parse(decodeURIComponent(cartData));
        displayCartSummary(orderData);
    } else if (productId) {
        const product = products.find(p => p.id === productId);
        if (product) {
            orderData = [{ ...product, quantity: 1 }];
            displaySingleProduct(product);
        }
    }

    // Metode pembayaran
    const methodCards = document.querySelectorAll('.payment-method-card');
    methodCards.forEach(card => {
        card.addEventListener('click', function () {
            methodCards.forEach(c => {
                c.classList.remove('active');
                c.setAttribute('aria-pressed', 'false');
            });
            this.classList.add('active');
            this.setAttribute('aria-pressed', 'true');
        });
    });

    // Submit form
    document.getElementById('paymentForm').addEventListener('submit', handleSubmit);
});

function formatRupiah(amount) {
    return 'Rp ' + amount.toLocaleString('id-ID');
}

function displaySingleProduct(product) {
    const summary = document.getElementById('productSummary');
    const totalEl = document.getElementById('summaryTotal');
    summary.innerHTML = `
        <div class="summary-product-item">
            <div>
                <div class="summary-product-name">${product.name}</div>
                <div class="summary-product-qty">1 item</div>
            </div>
            <div class="summary-product-price">${formatRupiah(product.price)}</div>
        </div>`;
    totalEl.textContent = formatRupiah(product.price);
}

function displayCartSummary(cart) {
    const summary = document.getElementById('productSummary');
    const totalEl = document.getElementById('summaryTotal');
    const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    summary.innerHTML = cart.map(item => `
        <div class="summary-product-item">
            <div>
                <div class="summary-product-name">${item.name}</div>
                <div class="summary-product-qty">${item.quantity}x @ ${formatRupiah(item.price)}</div>
            </div>
            <div class="summary-product-price">${formatRupiah(item.price * item.quantity)}</div>
        </div>`).join('');

    totalEl.textContent = formatRupiah(totalPrice);
}

async function handleSubmit(e) {
    e.preventDefault();

    const name  = document.getElementById('namaPembeli').value.trim();
    const phone = document.getElementById('nomorTelepon').value.trim();
    const email = document.getElementById('emailPembeli').value.trim();
    const paymentMethod = document.querySelector('.payment-method-card.active').dataset.method;

    const totalPrice = orderData.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    // Simpan order ke database
    if (currentSession) {
        try {
            await saveOrder({
                userEmail: currentSession.email,
                items: orderData.map(i => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity })),
                totalPrice,
                paymentMethod,
                namaPembeli: name,
                telepon: phone
            });
        } catch(err) {
            console.warn('Gagal menyimpan order:', err);
        }
    }

    // Isi detail popup
    const detailEl = document.getElementById('popupDetail');
    detailEl.innerHTML = `
        <div><strong>Nama:</strong> ${name}</div>
        <div><strong>Telepon:</strong> ${phone}</div>
        <div><strong>Email:</strong> ${email}</div>
        <div><strong>Metode:</strong> ${paymentMethod}</div>
        <div><strong>Total:</strong> ${formatRupiah(totalPrice)}</div>`;

    // Kirim WA & Email
    const productList = orderData.map(item =>
        `${item.name} (${item.quantity}x) - ${formatRupiah(item.price * item.quantity)}`
    ).join('%0A');

    const adminWhatsApp = '+6289563986225'; // 👈 Ganti nomor admin
    const adminEmail    = 'info@musicajaya.com'; // 👈 Ganti email admin

    const waMessage =
        `Halo, saya ingin memesan:%0A%0A` +
        `*Pembeli:* ${name}%0ATelepon: ${phone}%0AEmail: ${email}%0A%0A` +
        `*Pesanan:*%0A${productList}%0A%0A` +
        `*Total: ${formatRupiah(totalPrice)}*%0AMetode: ${paymentMethod}`;

    const emailSubject = 'Pemesanan Produk - MUSICA JAYA ELEKTRONIK';
    const emailBody =
        `Halo,%0A%0APemesanan baru:%0A%0ANama: ${name}%0ATelepon: ${phone}%0AEmail: ${email}%0A%0A` +
        `Produk:%0A${productList.replace(/%0A/g, '%0A')}%0A%0ATotal: ${formatRupiah(totalPrice)}%0AMetode: ${paymentMethod}`;

    window.open(`https://wa.me/${adminWhatsApp}?text=${waMessage}`, '_blank');
    setTimeout(() => {
        window.open(`mailto:${adminEmail}?subject=${emailSubject}&body=${emailBody}`, '_blank');
    }, 500);

    // Hapus cart jika dari keranjang
    if (orderData.length > 1) localStorage.removeItem('cart');

    // Tampilkan popup sukses
    const overlay = document.getElementById('successOverlay');
    overlay.removeAttribute('hidden');
    overlay.focus();
}
