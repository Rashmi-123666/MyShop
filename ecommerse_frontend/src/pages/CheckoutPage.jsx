
import { useContext, useState } from "react";
import { CartContext } from "../context/CartContext";
import { AuthContext } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import apiFetch from "../utils/api";
import "./CheckoutPage.css";


function loadRazorpayScript()
{
    return new Promise((resolve) => {

        const script = document.createElement("script");

        script.src = "https://checkout.razorpay.com/v1/checkout.js";

        script.onload = () => resolve(true);

        script.onerror = () => resolve(false);

        document.body.appendChild(script);
    });
}
function CheckoutPage() {
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        phone: "",
        address: "",
        city: "",
        state: "",
        pincode: ""
    });

    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState("COD");
    const { cart, setCart } = useContext(CartContext);
    const { logout } = useContext(AuthContext);
    const navigate = useNavigate();

    const totalPrice = cart.reduce(
        (total, item) =>
            total + item.product.price * item.quantity,
        0
    );

    function handleChange(event) {
        const { name, value } = event.target;

        setFormData({
            ...formData,
            [name]: value
    });
}
async function handleSubmit(event) {
    event.preventDefault();
    if (cart.length === 0) {
        alert("Your cart is empty");
        return;
    }
    const newErrors = {};

    if (!formData.name.trim()) {
        newErrors.name = "Name is required";
    }

    if (!formData.email.trim()) {
        newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        newErrors.email = "Enter a valid email address";
    }

    if (!formData.phone.trim()) {
        newErrors.phone = "Phone number is required";
    } else if (!/^\d{10}$/.test(formData.phone)) {
        newErrors.phone = "Enter a valid 10-digit phone number";
    }

    if (!formData.address.trim()) {
        newErrors.address = "Address is required";
    }

    if (!formData.city.trim()) {
        newErrors.city = "City is required";
    }

    if (!formData.state.trim()) {
        newErrors.state = "State is required";
    }

    if (!formData.pincode.trim()) {
        newErrors.pincode = "PIN code is required";
    } else if (!/^\d{6}$/.test(formData.pincode)) {
        newErrors.pincode = "Enter a valid 6-digit PIN code";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
        return;
    }

    try {
        setSubmitting(true);

        // COD PAYMENT
        if (paymentMethod === "COD") {
            const response = await apiFetch(
                "http://localhost:5000/orders",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        ...formData,
                        payment_method: "COD"
                    })
                },
                () => {
                    logout();
                    setCart([]);
                    navigate("/login");
                }
            );

            const data = await response.json();

            if (!response.ok) {
                alert(data.message || "Failed to place order");
                return;
            }

            setCart([]);
            alert("Order placed successfully!");
            navigate("/orders");
        }

        // ONLINE PAYMENT
        else {
            const loaded = await loadRazorpayScript();

            if (!loaded) {
                alert("Unable to load Razorpay. Please try again.");
                return;
            }

            const response = await apiFetch(
                "http://localhost:5000/orders/create-online-order",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(formData)
                },
                () => {
                    logout();
                    setCart([]);
                    navigate("/login");
                }
            );

            const data = await response.json();

            if (!response.ok) {
                alert(data.message || "Unable to create online order");
                return;
            }

let paymentFlowHandled=false;
const options = {
    key: import.meta.env.VITE_RAZORPAY_KEY_ID,
    amount: data.razorpay_order.amount,
    currency: data.razorpay_order.currency,
    name: "MyShop",
    description: "Online Shopping Payment",
    order_id: data.razorpay_order.id,

    modal:{
        ondismiss: function(){
            if(!paymentFlowHandled)
            {
                alert("Payment window closed. your order is still pending");
            }
        }
    },

    handler: async function (payment) {
        paymentFlowHandled = true;
        try {
            const verifyResponse = await apiFetch(
                "http://localhost:5000/orders/verify-payment",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        order_id: data.order_id,
                        razorpay_order_id: payment.razorpay_order_id,
                        razorpay_payment_id: payment.razorpay_payment_id,
                        razorpay_signature: payment.razorpay_signature
                    })
                },
                () => {
                    logout();
                    setCart([]);
                    navigate("/login");
                }
            );

            const verifyData = await verifyResponse.json();

            if (!verifyResponse.ok) {
                alert(verifyData.message || "Payment verification failed");
                return;
            }

            setCart([]);
            alert("Payment successful! Your order has been placed.");
            navigate("/orders");

        } catch (error) {
            console.error("PAYMENT VERIFICATION ERROR:", error);
            alert("Payment verification failed. Please contact support.");
        }
    },

    prefill: {
        name: formData.name,
        email: formData.email,
        contact: formData.phone
    },

    theme: {
        color: "#3399cc"
    }
};

const razorpay = new window.Razorpay(options);

razorpay.on("payment.failed", function (response) {
    paymentFlowHandled = true;
    console.error("PAYMENT FAILED:", response.error);
    alert("Payment failed. Please try again.");
});

razorpay.open();

        }

    } catch (err) {
        console.error("PLACE ORDER ERROR:", err);
        alert("Something went wrong. Please try again.");
    } finally {
        setSubmitting(false);
    }
}


    return (
        <main className="checkout-page">
            <div className="checkout-header">
                <p className="checkout-eyebrow">ALMOST YOURS</p>
                <h1>Checkout</h1>
                <p>Enter your details to complete your order.</p>
            </div>

            {cart.length === 0 ? (
                <section className="checkout-empty">
                    <h2>Your cart is empty</h2>
                    <p>Add some products before proceeding to checkout.</p>
                    <Link to="/products" className="checkout-primary-btn">
                        Continue Shopping
                    </Link>
                </section>
            ) : (
                <>
                    <section className="checkout-card">
                        <div className="checkout-section-heading">
                            <span className="checkout-step">01</span>
                            <div>
                                <h2>Customer Details</h2>
                                <p>Where should we deliver your order?</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} noValidate>
                            <div className="checkout-form-grid">
                                <div className="checkout-field">
                                    <label htmlFor="name">Full Name</label>
                                    <input
                                        id="name"
                                        name="name"
                                        type="text"
                                        placeholder="Enter your full name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        className={errors.name ? "input-error" : ""}
                                    />
                                    {errors.name && (
                                        <p className="field-error">{errors.name}</p>
                                    )}
                                </div>

                                <div className="checkout-field">
                                    <label htmlFor="email">Email Address</label>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        placeholder="you@example.com"
                                        value={formData.email}
                                        onChange={handleChange}
                                        className={errors.email ? "input-error" : ""}
                                    />
                                    {errors.email && (
                                        <p className="field-error">{errors.email}</p>
                                    )}
                                </div>

                                <div className="checkout-field">
                                    <label htmlFor="phone">Phone Number</label>
                                    <input
                                        id="phone"
                                        name="phone"
                                        type="tel"
                                        placeholder="10-digit mobile number"
                                        value={formData.phone}
                                        onChange={handleChange}
                                        className={errors.phone ? "input-error" : ""}
                                    />
                                    {errors.phone && (
                                        <p className="field-error">{errors.phone}</p>
                                    )}
                                </div>

                                <div className="checkout-field checkout-full-width">
                                    <label htmlFor="address">Delivery Address</label>
                                    <input
                                        id="address"
                                        name="address"
                                        type="text"
                                        placeholder="House number, street, area"
                                        value={formData.address}
                                        onChange={handleChange}
                                        className={errors.address ? "input-error" : ""}
                                    />
                                    {errors.address && (
                                        <p className="field-error">{errors.address}</p>
                                    )}
                                </div>

                                <div className="checkout-field">
                                    <label htmlFor="city">City</label>
                                    <input
                                        id="city"
                                        name="city"
                                        type="text"
                                        placeholder="Enter your city"
                                        value={formData.city}
                                        onChange={handleChange}
                                        className={errors.city ? "input-error" : ""}
                                    />
                                    {errors.city && (
                                        <p className="field-error">{errors.city}</p>
                                    )}
                                </div>

                                <div className="checkout-field">
                                    <label htmlFor="state">State</label>
                                    <input
                                        id="state"
                                        name="state"
                                        type="text"
                                        placeholder="Enter your state"
                                        value={formData.state}
                                        onChange={handleChange}
                                        className={errors.state ? "input-error" : ""}
                                    />
                                    {errors.state && (
                                        <p className="field-error">{errors.state}</p>
                                    )}
                                </div>

                                <div className="checkout-field">
                                    <label htmlFor="pincode">PIN Code</label>
                                    <input
                                        id="pincode"
                                        name="pincode"
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={6}
                                        placeholder="6-digit PIN code"
                                        value={formData.pincode}
                                        onChange={handleChange}
                                        className={errors.pincode ? "input-error" : ""}
                                    />
                                    {errors.pincode && (
                                        <p className="field-error">{errors.pincode}</p>
                                    )}
                                </div>
                            </div>

                            <div className="payment-section">
                                <h3>Choose Payment Method</h3>

                                <label className="payment-option">
                                    <input
                                        type="radio"
                                        name="paymentMethod"
                                        value="COD"
                                        checked={paymentMethod === "COD"}
                                        onChange={(e) => setPaymentMethod(e.target.value)}
                                    />
                                    <span>
                                        <strong>Cash on Delivery</strong>
                                        <small>Pay cash when your order is delivered.</small>
                                    </span>
                                </label>

                                <label className="payment-option">
                                    <input
                                        type="radio"
                                        name="paymentMethod"
                                        value="ONLINE"
                                        checked={paymentMethod === "ONLINE"}
                                        onChange={(e) => setPaymentMethod(e.target.value)}
                                    />
                                    <span>
                                        <strong>Online Payment</strong>
                                        <small>Pay online using UPI, cards or other supported methods.</small>
                                    </span>
                                </label>
                            </div>

                            <p className="checkout-form-note">
                                Please check your details before placing the order.
                            </p>

                            <button
                                type="submit"
                                className="checkout-primary-btn checkout-place-btn"
                                disabled={submitting}
                            >
                                {submitting ? "Placing Order..." : "Place Order"}
                            </button>
                        </form>
                    </section>

                    <section className="checkout-card checkout-summary">
                        <div className="checkout-section-heading">
                            <span className="checkout-step">02</span>
                            <div>
                                <h2>Order Summary</h2>
                                <p>Review the items in your order.</p>
                            </div>
                        </div>

                        <div className="summary-items">
                            {cart.map(item => (
                                <div
                                    className="summary-item"
                                    key={item.product.product_id}
                                >
                                    <div className="summary-product-info">
                                        <h3>{item.product.name}</h3>
                                        <p>
                                            ₹{Number(item.product.price).toLocaleString("en-IN")}
                                            {" "}× {item.quantity}
                                        </p>
                                    </div>

                                    <p className="summary-subtotal">
                                        ₹{(
                                            item.product.price * item.quantity
                                        ).toLocaleString("en-IN", {
                                            minimumFractionDigits: 2,
                                            maximumFractionDigits: 2
                                        })}
                                    </p>
                                </div>
                            ))}
                        </div>

                        <div className="summary-total">
                            <span>Total Amount</span>
                            <strong>
                                ₹{totalPrice.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2
                                })}
                            </strong>
                        </div>

                        <p className="summary-footer">
                            Your order total is calculated from the items in your cart.
                        </p>
                    </section>
                </>
            )}
        </main>
    );
}

export default CheckoutPage;
