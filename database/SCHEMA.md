# FARM2HOME — MongoDB Atlas Schema & Setup Guide

## 1. Project Analysis

Currently the repository contains a single frontend prototype file: [`index.html`](../index.html). There is no backend server, authentication layer, or database connection yet.

Every interactive feature in `index.html` maps cleanly to **6 MongoDB collections**:

| Collection | Model File | Source in `index.html` |
|---|---|---|
| `users` | [User.js](./models/User.js) | `#loginModal` (Email or Mobile, Password, Role: Consumer / Farmer) |
| `categories` | [Category.js](./models/Category.js) | `#categories` cards & `#categoryFilter` dropdown (5 categories) |
| `farmers` | [Farmer.js](./models/Farmer.js) | `#farmers` showcase cards & `#farmerForm` registration modal |
| `products` | [Product.js](./models/Product.js) | `const products = [...]` (16 items), `#search`, `#categoryFilter`, `#sort` |
| `carts` | [Cart.js](./models/Cart.js) | `let cart = []` & `#cartModal` (add, +/- qty, remove) |
| `orders` | [Order.js](./models/Order.js) | `#checkoutModal` & `#checkoutForm` (F2HXXXXXX order ID, COD/Online) |

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| FARMERS : "optional profile (role=farmer)"
    USERS ||--o| CARTS : "owns"
    USERS ||--o{ ORDERS : "places"
    CATEGORIES ||--o{ PRODUCTS : "classifies"
    FARMERS ||--o{ PRODUCTS : "sells"
    CARTS ||--o{ PRODUCTS : "references items"
    ORDERS ||--o{ PRODUCTS : "snapshots at checkout"
    ORDERS ||--o{ FARMERS : "tracks seller per item"

    USERS {
        ObjectId _id PK
        string name
        string email UK "optional if phone set"
        string phone UK "optional if email set"
        string passwordHash "select: false"
        string role "consumer | farmer | admin"
        string defaultAddress
        boolean isActive
        date lastLoginAt
    }

    CATEGORIES {
        ObjectId _id PK
        string name UK
        string slug UK
        string image
        string description
        number displayOrder
        boolean isActive
    }

    FARMERS {
        ObjectId _id PK
        ObjectId user FK "optional"
        string name
        string phone UK
        string email UK
        string location
        string state
        string[] specialities
        string specialitySummary
        string avatar
        string verificationStatus "pending | approved | rejected"
        boolean isActive
    }

    PRODUCTS {
        ObjectId _id PK
        string name
        string slug UK
        ObjectId category FK
        string categoryName
        ObjectId farmer FK
        string farmerName
        string location
        number price
        string currency "INR"
        string unit "kg | gram | dozen | litre | piece | bundle"
        string image
        string badge
        string description
        number stockQuantity
        date harvestDate
        boolean isAvailable
    }

    CARTS {
        ObjectId _id PK
        ObjectId user FK "unique if set"
        string sessionId UK "unique if guest"
        array items "product ObjectId + quantity"
    }

    ORDERS {
        ObjectId _id PK
        string orderNumber UK "e.g. F2H482910"
        ObjectId user FK "optional for guest"
        object deliveryDetails "name, phone, address"
        array items "immutable product & price snapshot"
        number subtotal
        number deliveryFee
        number totalAmount
        string paymentMethod "COD | ONLINE"
        string paymentStatus "pending | paid | failed | refunded"
        string orderStatus "placed | confirmed | packed | shipped | delivered | cancelled"
        string notes
    }
```

---

## 3. Key Design Decisions & Indexes

- **Flexible Login (`users`)**: Partial unique indexes on `email` and `phone` plus a `pre("validate")` hook ensure users can register/sign in with either email or mobile number (matching `#loginModal`).
- **Fast Search, Filter & Sort (`products`)**:
  - Compound index `{ isAvailable: 1, categoryName: 1, price: 1 }` powers the category dropdown and Low-to-High / High-to-Low price sort.
  - Text index on `{ name, farmerName, location, description }` powers the search bar.
- **Historical Accuracy (`orders`)**: Each order item stores snapshots (`productName`, `farmerName`, `unitPrice`, `unit`, `lineTotal`) so past receipts remain accurate even if a farmer later changes a product's price or name.
- **Farmer Order Dashboard (`orders`)**: Index `{ "items.farmer": 1, createdAt: -1 }` lets farmers quickly query orders that include their produce.
- **Price Integrity (`carts` & `orders`)**: `carts` intentionally omit prices. Always fetch current `price` from `products` on the server during checkout and compute `subtotal` / `totalAmount` backend-side.

---

## 4. Connect to MongoDB Atlas (Step by Step)

> **Important:** Never put your MongoDB Atlas connection string inside `index.html` or client-side JavaScript. Browser apps must talk to a backend API (e.g., Node.js + Express), and only that backend connects to MongoDB Atlas.

1. **Create a free Atlas Cluster**: Sign in to MongoDB Atlas, create an M0 cluster, add a database user (save the username & password), and whitelist your IP address under **Network Access**.
2. **Copy the connection string**: Click **Connect → Drivers → Node.js** and copy the `mongodb+srv://...` URI.
3. **Install Node.js** (not currently installed on this machine's PATH), then initialize dependencies in your project folder:
   ```powershell
   npm init -y
   npm install mongoose dotenv
   ```
4. **Create `.env`** from [`database/.env.example`](./.env.example) and paste your Atlas URI (add `.env` to `.gitignore`).
5. **Seed the database** with the exact 5 categories, 3 farmers, and 16 products from `index.html`:
   ```powershell
   node database/seed/seedData.js
   ```
6. **Build your Express API layer** (next step) importing models from [`database/models/index.js`](./models/index.js):
   - `GET /api/categories` — load category cards
   - `GET /api/products?search=&category=&sort=` — search, filter, sort
   - `GET /api/farmers` — approved farmers list
   - `POST /api/farmers/register` — save `#farmerForm` (`verificationStatus: "pending"`)
   - `POST /api/auth/register` & `POST /api/auth/login` — bcrypt + JWT auth
   - `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:productId`, `DELETE /api/cart/items/:productId`
   - `POST /api/orders` — validate stock, recompute totals from `products`, create `Order`, clear cart

## 5. Recommended `.gitignore` Entries

```gitignore
node_modules/
.env
*.log
```
