# PERN PROJECT CONTEXT SNAPSHOT
Purpose: compact project context that can be supplied in a future conversation so the assistant can understand the current architecture without re-reading every source file.

## PROJECT
- Stack: PERN (PostgreSQL, Express, React, Node), Sequelize ORM.
- E-commerce app.
- Frontend: React + Redux Toolkit + Axios.
- Backend: Express + Sequelize + JWT + bcrypt.
- Database: PostgreSQL.
- Current documented domain: authentication, silent users, carts, pincode-based shipping/tax.
- Do not invent missing routes/models/config; ask for them if exact implementation is needed.

## CORE ARCHITECTURE
React UI
→ Redux Toolkit createAsyncThunk
→ Axios instance
→ Express route
→ validateUser middleware for protected routes
→ controller
→ Sequelize model
→ PostgreSQL

Authentication uses TWO concepts:
1. `sessionId`: browser/session identity, supports silent/guest user and guest cart.
2. JWT: authenticated identity based on `user.id`.

Tokens:
- Access token: JWT `{ id }`, ACCESS_TOKEN_SECRET, expires `15m`.
- Refresh token: JWT `{ id }`, REFRESH_TOKEN_SECRET, expires `7d`.
- Access token is kept in frontend JS memory (`let accessToken = null`), not localStorage.
- Refresh token is set as a cookie with `httpOnly: true`, `secure: true`, `sameSite: "Strict"` and stored in User.refreshToken.
- Axios uses `withCredentials: true`.

## FRONTEND: SESSION
`getSessionId()`:
- Reads `sessionStorage["sessionId"]`.
- If absent, generates `"xxxx-xxxx-xxxx-xxxx"` using random hex digits.
- Stores it in sessionStorage.
- Returns it.

Axios request interceptor:
- gets sessionId
- gets pincode from sessionStorage, default `"100001"`
- if accessToken exists: `Authorization: Bearer <token>`
- if sessionId exists: `session-id: <sessionId>`
- if pincode exists: `pincode: <pincode>`

Axios response interceptor:
- if response status is `403` and request has not been retried:
  - POST `http://localhost:8000/user/refreshToken` with `withCredentials:true`
  - receive new accessToken
  - update in-memory accessToken
  - retry original request with new Authorization header
- if refresh fails: accessToken becomes null and error is rejected.

## REDUX USER STATE
Initial state:
- id: null
- name: null
- email: null
- phoneNumber: null
- sessionId: null
- isAdmin: false
- isAuthenticated: false
- status: "idle"
- error: null
- isInitialized: false

Thunks:
### registerUser
`POST /user/register`
body: `{name,email,password,phoneNumber}`
On success Redux marks status succeeded.
Backend upgrades existing silent user.

### loginUser
`POST /user/login`
body: `{email,password}`
Axios automatically supplies session-id and pincode.
Backend returns `accessToken` and `user`.
Thunk calls `setAccessToken(accessToken)`.
Redux fulfilled:
- id/name/email/phoneNumber/sessionId/isAdmin from returned user
- isAuthenticated=true
- status=succeeded

### logoutUser
`GET /user/logout`
On HTTP 200:
- `setAccessToken(null)`
Redux clears user data and sets isAuthenticated=false, isInitialized=true.

### fetchUserProfile
`GET /user/profile`
If no usable user: returns null and Redux sets isAuthenticated=false, isInitialized=true.
If user exists: Redux populates user fields, isAuthenticated=true, isInitialized=true.
If backend response contains accessToken, thunk also calls setAccessToken(accessToken).

## BACKEND: USER MODEL
User fields:
- id (implicit Sequelize primary key)
- name STRING nullable
- email STRING nullable, unique, isEmail validation
- password STRING nullable
- sessionId STRING non-null, unique
- refreshToken STRING nullable
- phoneNumber STRING nullable
- isActive BOOLEAN non-null, default true
- isAdmin BOOLEAN non-null, default false
- timestamps true

Associations:
- User.hasMany(Address, foreignKey userId, as addresses)
- User.hasMany(Cart, foreignKey userId, as carts)
- User.hasMany(Order, foreignKey userId, as orders)

## BACKEND: JWT UTILITY
`generateAccessToken(id)`:
`jwt.sign({ id }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: "15m" })`

`generateRefreshToken(id)`:
`jwt.sign({ id }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: "7d" })`

## BACKEND: validateUser
Expected request requirement: `session-id` header is mandatory.

Algorithm:
1. Read Authorization header and session-id.
2. If no session-id: HTTP 400.
3. If Authorization exists:
   - take second space-separated token (`Bearer <token>`)
   - verify with ACCESS_TOKEN_SECRET
   - decoded.id → userId
   - find User by PK
   - if not found → 401
   - isAuth=true
   - isAdmin=user.isAdmin
   - invalid/expired token → 401
4. `User.findOrCreate({ where:{sessionId}, defaults:{} })`
5. If no JWT userId: use sessionUser.id.
6. If JWT userId exists but `sessionUser.id !== userId`: HTTP 202 with message that session ID is already in use by another user.
7. Set:
   - req.userId=userId
   - req.isAdmin=isAdmin
   - req.isAuth=isAuth
8. next()

IMPORTANT: this middleware is both authentication middleware and silent-user/session resolver.

## BACKEND: USER ROUTES
- POST `/user/register` → registerUser
- POST `/user/login` → loginUser
- GET `/user/profile` → validateUser → getUser
- POST `/user/refreshToken` → refreshToken
- GET `/user/logout` → validateUser → logoutUser
- PUT `/user/update` → validateUser → updateUser

## BACKEND: USER CONTROLLER
### registerUser
- reads name,email,password,phoneNumber from body
- reads session-id header
- requires session-id
- requires all four profile fields
- finds User by sessionId
- checks email uniqueness
- sets name/email/phoneNumber
- bcrypt.hash(password,10)
- saves user
- returns 201

### loginUser
- reads email/password body
- reads session-id header
- reads pincode header
- requires session-id and credentials
- finds User by email
- bcrypt.compare(password,user.password)
- generates access + refresh tokens
- saves refresh token on User
- has 4 session/cart cases:

Case 1:
`sessionId === user.sessionId`
→ set refresh cookie → return accessToken + user.

Case 2:
sessionId differs, sessionUser exists, sessionCart does not exist
→ user.sessionId=sessionId
→ sessionUser.sessionId=`session-${Date.now()}`
→ save both
→ set refresh cookie → return.

Case 3:
sessionCart exists but userCart does not
→ sessionCart.userId=user.id
→ user.sessionId=sessionId
→ sessionUser.sessionId=`session-${Date.now()}`
→ save
→ set refresh cookie → return.

Case 4:
both carts exist
→ find active CartItems in session cart
→ matching user-cart item defined by `name + weight`
→ if found: existingItem.quantity += item.quantity
→ else create CartItem copying product/item fields
→ calculate merged totalCost and totalWeight
→ find Pincode by pincode header
→ extraWeightCharge = extraCostPerKg * totalMergedWeight
→ shippingCharge = pincode.shippingCharge + extraWeightCharge
→ taxAmount = totalMergedCost * pincode.tax / 100
→ finalTotal = totalMergedCost + taxAmount + shippingCharge
→ save totals on userCart
→ sessionCart.isActive=false
→ set user/session IDs
→ save
→ set refresh cookie → return accessToken + user

### refreshToken
- reads `req.cookies.refreshToken`
- missing → 401
- jwt.verify using REFRESH_TOKEN_SECRET
- User.findByPk(decoded.id)
- requires stored user.refreshToken === cookie token
- generates new access token
- returns `{accessToken}`
- invalid → 403

### logoutUser
- requires req.userId
- finds User
- refreshToken=null
- sessionId=`session-${Date.now()}`
- save
- clearCookie("refreshToken")
- return 200

### updateUser
- req.userId
- reads name,email,phoneNumber,password
- finds User
- checks email uniqueness if changed
- updates supplied fields
- bcrypt hashes supplied password
- saves
- returns user

### getUser
- req.userId
- User.findByPk(userId, attributes exclude password)
- returns `{user: user || {}}`

## CART CONTROLLER — SUPPLIED BEHAVIOR
Imports Product, ProductCost, Pincode, Cart, CartItem.

All cart operations use `req.userId`, which comes from validateUser.

### addToCart
- body: productId, weight, quantity
- header: pincode
- validate product exists
- validate ProductCost for productId+weight
- validate Pincode
- find Cart by userId; create if absent with totals zero
- find active CartItem by cartId+productId+weight
- existing → quantity += quantity and recalc item totalCost
- missing → create CartItem with product snapshot fields
- fetch active items
- totalWeight = sum(quantity * parseFloat(weight))
- extraWeightCharge = pincode.extraCostPerKg * totalWeight
- shippingCharge = pincode.shippingCharge + extraWeightCharge
- totalCost = sum(item.totalCost)
- taxAmount = totalCost * pincode.tax / 100
- finalTotal = totalCost + taxAmount + shippingCharge
- save cart totals
- return cart + cartItem

### getCartItems
- find Cart by userId
- no cart → `{cartItems:[]}`
- return active CartItems

### updateCartItem
- URL productId
- body quantity, weight
- header pincode
- quantity must be >=1
- find user's cart
- find active CartItem by cartId+productId+weight
- find ProductCost
- find Pincode
- set quantity and item totalCost
- recalculate weight, extra weight charge, shipping, total, tax, finalTotal
- save cart

### removeCartItem
- URL productId
- body weight
- header pincode
- find user's cart and item
- soft delete: `cartItem.isActive=false`
- recalculate remaining active items and cart totals
- if no items, totals reset to zero
- save

### getCartSummary
- find cart by userId
- no cart or no active items → empty response
- otherwise return cart + active cartItems

## CART BUSINESS RULES CURRENTLY DOCUMENTED
- Active CartItems are identified with `isActive:true`.
- Removal is a soft delete.
- Cart totals are recalculated after add/update/remove.
- Pincode controls shipping and tax.
- Extra weight charge is currently calculated as `extraCostPerKg * totalWeight`.
- A commented alternative threshold formula exists in source but is NOT the active formula.
- Cart merge happens during login.

## END-TO-END AUTH FLOW
Guest:
sessionStorage sessionId
→ Axios session-id
→ validateUser findOrCreate silent User
→ req.userId
→ cart belongs to silent User

Registration:
silent User
→ register
→ add name/email/phone/password hash
→ same User becomes registered account

Login:
email/password
→ bcrypt
→ JWTs
→ refresh cookie
→ reconcile session/user carts
→ Redux user state + in-memory access token

Authenticated API:
Redux/React
→ Axios Authorization Bearer + session-id
→ validateUser
→ req.userId
→ controller
→ Sequelize
→ PostgreSQL

Expired access token:
403
→ Axios refresh endpoint
→ refresh cookie
→ backend verifies refresh token + DB copy
→ new access token
→ retry original request

Logout:
logout endpoint
→ refreshToken=null
→ reset sessionId
→ clear cookie
→ frontend accessToken=null
→ Redux user state cleared

## FILES CURRENTLY REPRESENTED
- User model
- User controller
- JWT generator utility
- validateUser middleware
- user routes
- Redux user actions/thunks
- Redux user slice
- Axios utility
- initSession utility
- cart controller

## FILES STILL NEEDED FOR COMPLETE PROJECT CONTEXT
Exact route wiring:
- cart routes

Exact models:
- Cart
- CartItem
- Product
- ProductCost
- Pincode
- Address
- Order
- any other relevant models

Server setup:
- app/server entry
- CORS config
- cookie-parser setup
- Sequelize/database config if relevant

Frontend, if documenting complete UI flow:
- Login component
- Register component
- app/router/auth initialization
- cart actions/slice
- cart components

## IMPORTANT CONTEXT RULE
When using this snapshot later:
- Treat supplied implementation as source of truth.
- Do not silently "fix" or redesign behavior.
- If a requested answer depends on a missing file, ask for that file.
- The assistant can infer architecture from this snapshot, but exact route/model/schema details not listed above are unknown.

# ITERATION UPDATE — PRODUCT / PINCODE / FRONTEND SEARCH / AXIOS CONTEXT

## PRODUCT DOMAIN

### Product model
- Table/model: `Product`.
- Fields:
  - `id`: implicit Sequelize primary key.
  - `image`: STRING.
  - `name`: STRING.
  - `slug`: STRING.
  - `description`: TEXT.
  - `category`: STRING.
  - `shelfLife`: INTEGER.
  - `isActive`: BOOLEAN.
- Association:
  - `Product.hasMany(ProductCost, { foreignKey: 'productId', as: 'costs', onDelete: 'CASCADE', onUpdate: 'CASCADE' })`.

### ProductCost model
- Table/model: `ProductCost`.
- Fields:
  - `id`: implicit Sequelize primary key.
  - `productId`: INTEGER, required.
  - `weight`: FLOAT.
  - `cost`: FLOAT.
- Association:
  - `ProductCost.belongsTo(Product, { foreignKey: 'productId', as: 'product', onDelete: 'CASCADE', onUpdate: 'CASCADE' })`.
- A Product therefore supports multiple weight/price variants through ProductCost.

### Product controller
#### getProducts
- Reads query parameters: `category`, `page` (default 0), `search` (default empty string).
- Reads `pincode` from request headers.
- Fixed page size is 6.
- Offset is `page * 6`.
- Requires pincode and validates it against the Pincode table.
- Product filter always requires `isActive: true`.
- Category filter is applied when category exists and is not `All`.
- Search checks `name`, `category`, and `description` using PostgreSQL `iLike`.
- Counts matching products before fetching the page.
- Includes ProductCost using alias `costs`.
- Orders by `createdAt DESC`.
- Adds a computed `available` property:
  - `available = product.shelfLife >= pincodeData.shelfLife`.
- Returns `currentPage`, `totalPages`, `totalProducts`, and `products`.
- If no products match, returns an empty product list with `totalPages: 0`.

#### addProduct
- Reads `name`, `description`, `category`, `slug`, `shelfLife`, `isActive`, and `costs` from request body.
- Image is received through Multer as `req.file` and stored as `req.file.path`; fallback string is `imageNotProvided`.
- Creates Product first.
- Parses `costs` as an array/JSON string.
- Each ProductCost stores `productId`, `weight`, and `cost` as floats.
- Uses `ProductCost.bulkCreate`.

#### updateProduct
- Reads `productId` from URL.
- Updates Product fields: name, slug, description, category, shelfLife, isActive.
- Parses costs.
- If parsed costs contain entries, destroys existing ProductCost records for the product and bulk-creates the supplied costs.
- Fetches and returns the updated Product including `costs`.
- Although the route accepts an uploaded image through Multer, the current controller does not update `product.image` from `req.file`.

#### deleteProduct
- Finds Product by id.
- Performs a soft delete by setting `isActive=false`.
- Returns `{ id: productId, message }`.

## PRODUCT ROUTES
- `GET /products/` → `getProducts`.
- `POST /products/addProduct` → Multer `upload.single('image')` → `addProduct`.
- `PUT /products/updateProduct/:productId` → Multer `upload.single('image')` → `updateProduct`.
- `PUT /products/deleteProduct/:productId` → `deleteProduct`.
- `validateUser` is imported in this route file but is currently NOT applied to these product routes.

## PRODUCT REDUX ACTIONS
- `fetchProducts(params)` → `GET /products` with query params.
- `addProduct(formData)` → `POST /products/addProduct` with multipart/form-data.
- `updateProduct({productId, formData})` → `PUT /products/updateProduct/:productId` with multipart/form-data.
- `deleteProduct(productId)` → `PUT /products/deleteProduct/:productId`.

## PRODUCT REDUX SLICE
Initial state:
- `items: []`
- `currentPage: 0`
- `totalPages: 0`
- `totalProducts: 0`
- `status: 'idle'`
- `error: null`

Behavior:
- `fetchProducts.fulfilled` replaces `items` and pagination metadata.
- `addProduct.fulfilled` pushes returned Product into `items`.
- `updateProduct.fulfilled` replaces matching product by id.
- `deleteProduct.fulfilled` removes matching product from Redux state using returned id.
- Product list is explicitly refreshed by Admin after add/update/delete.

## CUSTOMER PRODUCTS PAGE — `Products.jsx`
- Uses React Router `useSearchParams` for category/page state.
- Categories currently listed in UI:
  - `All`
  - `Kaju`
  - `Laddu`
  - `Gifts`
  - `SpecialSweets`
  - `MysorePak`
- Reads:
  - `category = searchParams.get('category') || 'All'`
  - `page = parseInt(searchParams.get('page')) || 0`
- On category/page change, dispatches `fetchProducts({ category, page })`.
- Category changes reset page to 0.
- Pagination is URL-driven.
- Uses `ProductCard` for every returned product.
- Mobile uses `FilterDrawer`.
- Product page does not currently pass `search` to `fetchProducts`; search is handled by a separate SearchDetails page.

## CUSTOMER PRODUCT CARD — `ProductCard.jsx`
- Receives one Product.
- Builds image URL as `http://localhost:8000/${product.image}`.
- Gets available weights from `product.costs`.
- First cost weight is selected by default.
- Selected price is found by matching selected weight against ProductCost.
- Finds current cart item by:
  - `productId`
  - matching `weight`.
- Add operation calls `addToCart({productId, weight, quantity:1})`.
- Increase calls `updateCartItem` with quantity + 1.
- Decrease calls `updateCartItem` with quantity - 1 when quantity > 1.
- If quantity is 1, decrease calls `removeCartItem`.
- After each cart mutation it calls `fetchCartItems()`.
- The component does not currently check the backend-computed Product `available` property before allowing cart operations.
- Product variant identity in the frontend is effectively `productId + weight`.

## ADMIN PRODUCT PAGE — `Admin.jsx`
- Uses the same ProductCard for product display.
- Supports add, edit, delete, and pagination.
- Form fields:
  - name
  - slug
  - description
  - category
  - shelfLife
  - isActive
  - costs[] containing weight + cost
  - image
- Costs can be dynamically added or removed.
- Form is converted to `FormData`.
- Costs are JSON-stringified after float conversion.
- Image is appended only when a file is selected.
- Add → `addProduct(payload)`.
- Edit → `updateProduct({productId, formData:payload})`.
- After add/update, product list is refreshed with `fetchProducts({})`.
- Delete dispatches `deleteProduct(id)` and refreshes products.
- Editing an existing product loads its current ProductCost entries into the form.
- Admin pagination calls `fetchProducts({page: pageNumber})`.

## PINCODE DOMAIN

### Pincode model
Fields:
- `id`: implicit Sequelize primary key.
- `code`: STRING.
- `shelfLife`: INTEGER.
- `shippingCharge`: FLOAT.
- `estimatedDays`: INTEGER.
- `extraCostPerKg`: FLOAT.
- `tax`: FLOAT.

The Pincode record is currently the source of several delivery/calculation rules:
- minimum/required shelf-life for delivery availability.
- base shipping charge.
- estimated delivery days.
- extra cost per kg.
- tax percentage.

### Pincode controller
`checkPincode`:
- Reads `pincode` from request headers.
- Finds Pincode by `code`.
- Invalid pincode → HTTP 400 `{message:'Invalid Pincode'}`.
- Valid pincode → HTTP 200 with `estimatedDays` and `message:'Valid Pincode'`.
- Server error → HTTP 500.

### Pincode route
- `GET /pincode/` → `validateUser` → `checkPincode`.
- Therefore pincode validation is tied to the current silent/authenticated user resolution because `validateUser` runs first.

## PINCODE FRONTEND ACTION
`validatePincode(pincode)`:
- Calls `GET /pincode`.
- Sends pincode header.
- If response is successful and contains `estimatedDays`, calls `setPincode(pincode)`.
- Pincode is stored in sessionStorage only after successful validation.
- Returns `{pincode, estimatedDays}` to Redux.

## SEARCH PAGE — `SearchDetails.jsx`
- Route parameter: `query` from `useParams()`.
- When query exists, dispatches `fetchProducts({search: query})`.
- Reads products from `state.products.items`.
- Renders ProductCard for each result.
- Backend search therefore supports name/category/description matching.
- Search page itself does not pass category/page/pincode; Axios supplies pincode automatically.
- Search result rendering uses the same ProductCard/cart behavior as normal product listing.

## FRONTEND AXIOS — CURRENT IMPLEMENTATION

### Axios instance
- Base URL: `http://localhost:8000`.
- `withCredentials: true` is enabled so cookies such as the refresh token are sent.
- Access token is stored only in JavaScript memory:
  - `let accessToken = null`.
- Access token is not stored in localStorage.

### Pincode storage
- `getPincode()` reads `sessionStorage['pincode']`.
- If absent, current implementation returns default pincode `100001`.
- `setPincode(pincode)` stores it in sessionStorage.

### Request interceptor
For every request:
1. `getSessionId()` retrieves/creates the browser session ID.
2. Pincode is taken from an explicitly supplied header if present; otherwise from `getPincode()`.
3. If accessToken exists, adds `Authorization: Bearer <accessToken>`.
4. Adds `session-id` header.
5. Adds `pincode` header.

This means most API requests automatically carry:
- Authorization when logged in.
- session-id for silent/guest identity.
- pincode for delivery/shipping logic.

### Response interceptor
- Only HTTP `403` triggers the refresh flow.
- Prevents infinite retry using `_retry`.
- Calls `POST http://localhost:8000/user/refreshToken` directly with `withCredentials:true`.
- Stores returned accessToken in memory.
- Adds new Authorization header to the original request.
- Retries the original request using Axios.
- If refresh fails, clears in-memory accessToken and rejects the error.

### Access token setter
`setAccessToken(token)` updates the module-level in-memory variable.

## SESSION STORAGE — CURRENT ROLE
SessionStorage currently stores at least:
- `sessionId`
- `pincode`

`sessionId` is generated by `initSession.jsx` as:
- pattern: `xxxx-xxxx-xxxx-xxxx`
- each x is a random hexadecimal digit.

Lifecycle currently documented:
- Browser/session starts → getSessionId creates/reuses sessionId.
- Axios attaches it to API requests.
- Backend `validateUser` uses it to find/create a silent User.
- Guest cart is therefore associated with that silent User.
- Registration upgrades that User into the registered account.
- Login can reconcile the session User/cart with the registered User/cart.
- Logout currently changes the database User's sessionId to `session-${Date.now()}` and clears refresh token/cookie, while the browser's old sessionStorage `sessionId` remains unless some separate frontend logout code removes or replaces it.

IMPORTANT: The supplied Axios/initSession/logout material does NOT yet show a frontend `sessionStorage.removeItem('sessionId')` or regeneration after logout. Therefore this behavior should not be assumed to exist until the actual logout component/action and `initSession.jsx` are reviewed.

## PRODUCT/PINCODE/CART RELATIONSHIP

```text
Browser sessionStorage
  ├── sessionId
  └── pincode
        │
        ▼
Axios request interceptor
  ├── session-id header
  └── pincode header
        │
        ▼
validateUser (protected routes)
  └── resolves req.userId
        │
        ├───────────────┐
        ▼               ▼
     Product         Cart
        │               │
 ProductCost       CartItem
 weight/cost       productId + weight
        │               │
        └───────┬───────┘
                ▼
             Pincode
       ├── shelfLife
       ├── shippingCharge
       ├── extraCostPerKg
       ├── tax
       └── estimatedDays
```

## UPDATED FILE COVERAGE
The context source now represents these additional areas:
- Product model
- ProductCost model
- Product controller
- Product routes
- Product Redux actions
- Product Redux slice
- Customer Products page
- Customer ProductCard
- Admin product management page
- Pincode model
- Pincode controller
- Pincode routes
- Pincode Redux action
- SearchDetails page
- Axios utility
- sessionStorage behavior for sessionId and pincode

## STILL NEEDED — NEXT FILES TO COMPLETE THE FLOW
Highest priority:
1. `initSession.jsx` — exact session ID generation/retrieval implementation.
2. **Frontend logout action/thunk + logout component/button** — especially anything that clears sessionStorage, Redux, cookies, or navigates after logout.
3. **Cart Redux slice** — to connect cart API responses to frontend state.
4. **Cart UI components/pages** — Cart page and any cart summary/checkout components.
5. **Pincode Redux slice/component** — to understand how validated pincode and estimated delivery days are displayed/used.
6. **App.jsx / router / auth initialization** — to understand startup session restoration and protected/admin routes.
7. Server entry (`server.js`/`app.js`) — CORS, cookie-parser, route mounting, uploads/static files.
8. Address and Order models/controllers/routes when moving into checkout/order/payment.

For the next iteration, provide `initSession.jsx` and the frontend logout implementation first. Do not send unrelated files until those are reviewed.

# ITERATION UPDATE — SEARCH / AXIOS / SESSION ID / HEADER / PINCODE TRIGGER ANALYSIS (2026-08-15)

## SEARCH DETAILS — `SearchDetails.jsx`
- Route parameter: `query` from `useParams()`.
- When `query` exists, the component dispatches `fetchProducts({ search: query })`.
- Products are read from `state.products.items`.
- Results are rendered through the shared `ProductCard` component.
- The search page itself does NOT manually send a pincode header.
- The Axios interceptor automatically adds the pincode to the request.

## AXIOS — `utils/axios.jsx`
### Pincode handling
- `getPincode()` reads `pincode` from `sessionStorage`.
- If no pincode exists, it currently returns the fallback string `"100001"`.
- `setPincode(pincode)` stores the selected/validated pincode in `sessionStorage`.
- Every request made through the `API` Axios instance runs through the request interceptor.
- The interceptor obtains the pincode using:

```text
config.headers["pincode"] || getPincode()
```

- It then places the pincode into:

```text
config.headers["pincode"]
```

### Session ID handling
- The Axios interceptor calls `getSessionId()` for every request.
- If a session ID exists, it is added as:

```text
config.headers["session-id"] = sessionId
```

### Authentication handling
- If an in-memory access token exists, Axios adds:

```text
Authorization: Bearer <accessToken>
```

- `withCredentials: true` allows the refresh-token cookie to be sent.
- On HTTP 403, the response interceptor attempts `/user/refreshToken` and retries the original request with the newly received access token.

## SESSION ID — `utils/initSession.jsx`
- `getSessionId()` first checks `sessionStorage` for `sessionId`.
- If absent, it generates a new ID using the pattern:

```text
xxxx-xxxx-xxxx-xxxx
```

- The generated value is immediately stored in `sessionStorage`.
- Therefore, merely calling `getSessionId()` can create the browser's session ID.

## IMPORTANT — WHERE IS THE PINCODE ACTUALLY TRIGGERED?
From the files supplied so far, the `Header.jsx` component does NOT directly call `setPincode()`.

The Header only:
- reads pincode from Redux:

```text
state.pincode.value
```

- opens the `<Pincode />` component/modal when the user clicks the delivery-pincode area.

The actual pincode-selection/validation trigger is therefore NOT fully visible in the supplied Header code.

### What is confirmed
```text
Header
   │
   │ user clicks "Delivering to <pincode>"
   ▼
showPincode = true
   │
   ▼
<Pincode setShowPincode={setShowPincode} />
```

The supplied Header stops at rendering the `Pincode` component. The code that actually validates the entered pincode and calls `setPincode()` is in a file that has not been supplied in this iteration.

### What happens after a pincode is stored
```text
Pincode component
      │
      │ validate pincode
      ▼
setPincode(pincode)
      │
      ▼
sessionStorage.pincode
      │
      ▼
Axios getPincode()
      │
      ▼
request header: pincode
      │
      ├───────────────┐
      ▼               ▼
GET /products     Cart API calls
      │               │
      ▼               ▼
Pincode.findOne({ code: pincode })
```

## PRODUCT LISTING — `Products.jsx`
- Reads `category` and `page` from URL search parameters.
- Dispatches `fetchProducts({ category, page })`.
- It does not explicitly pass pincode.
- Axios automatically adds the current pincode header.
- Backend `getProducts` uses that pincode to determine product availability based on shelf life.

## ADMIN — `Admin.jsx`
- Uses the product Redux actions for add/update/delete/fetch.
- Product form contains shelfLife and multiple ProductCost weight/cost entries.
- Admin does not directly manage Pincode in the supplied code.
- Admin product fetches also go through Axios, so the Axios interceptor can add the current pincode header.

## HEADER — `Header.jsx`
- Displays the current pincode from Redux state.
- Clicking the delivery location toggles `showPincode`.
- When `showPincode` is true, `<Pincode setShowPincode={setShowPincode} />` is rendered inside the modal.
- Header does not itself validate or persist the pincode.
- Header logout calls `logoutUser()` and then refreshes cart items.
- Header renders the shared search overlay and cart link.

## LAYOUT — `Layout.jsx`
```text
Layout
├── Header
├── main → page content
└── Footer
```

Because most pages use `Layout`, the Header and therefore the Pincode modal/search UI are available globally on those pages.

## PINCODE TRIGGER STATUS
### Confirmed
- Axios automatically attaches pincode to API requests.
- `getPincode()` reads from sessionStorage and has fallback `100001`.
- Header opens the Pincode component.
- Header reads the pincode from Redux.
- Backend receives the pincode through `req.headers.pincode`.

### Still missing
The exact code that performs the user-entered-pincode flow is still required:

```text
Pincode.jsx
```

Also useful to confirm the Redux flow:

```text
pincodeActions.js / pincodeActions.jsx
pincodeSlice.js
```

If those files show the dispatch/validation logic, they will establish the exact point where:

```text
user enters pincode
→ validatePincode()
→ API GET /pincode
→ backend checkPincode()
→ setPincode()
→ sessionStorage
→ Redux state
```

## NEXT FILE REQUEST
Please provide these next:

1. `Pincode.jsx` — highest priority; this is the missing trigger you are asking about.
2. Pincode Redux action/thunk file.
3. Pincode Redux slice.

After those, we can trace the pincode flow completely from **user click → UI input → API → backend → sessionStorage → Redux → Axios headers → Product/Cart calculations**.

# UPDATED CONTEXT — PINCODE FRONTEND FILES SUPPLIED IN CHAT (2026-08-15)

## Pincode component — `Pincode.jsx`

Purpose: UI for entering, changing, validating, and displaying the currently selected delivery pincode.

### Redux dependencies
- Imports `validatePincode` from `redux/Actions/pincodeActions.jsx`.
- Reads from `state.pincode`:
  - `value` → current pincode
  - `status` → validation/loading state
  - `error` → backend/validation error

### Local state
- `localPincode`: editable input value, initialized from Redux pincode.
- `changePincode`: controls whether the editable input is shown.
  - initialized to `!pincode`.
- `inputError`: client-side validation error.
- `cardRef`: used for outside-click detection.

### When the pincode modal is opened
The Header controls the modal with `showPincode`.

Header behavior:
```text
User clicks "Delivering to <pincode>"
        ↓
setShowPincode(!showPincode)
        ↓
<Pincode setShowPincode={setShowPincode} />
```

### Applying a pincode
`handleApplyPin()` performs client-side validation first:
```text
/^\d{6}$/
```
Therefore only exactly six numeric digits are accepted by the UI.

If invalid:
```text
inputError = "Please enter a valid 6-digit pincode"
```

If valid:
```text
dispatch(validatePincode(localPincode))
```

The component currently calls:
```text
dispatch(validatePincode(localPincode)).then(() => setShowPincode(false))
```
This means the modal-closing callback is attached to the thunk promise regardless of whether the thunk is fulfilled or rejected. However, the `useEffect` also closes the modal when the Redux status is successful and the values match.

### Successful validation flow
```text
Pincode.jsx
   │
   │ dispatch(validatePincode(localPincode))
   ▼
pincodeActions.jsx
   │
   │ GET /pincode
   │ header: pincode
   ▼
Axios interceptor
   │
   │ adds session-id + pincode
   ▼
Backend /pincode route
   │
   ▼
validateUser
   │
   ▼
checkPincode
   │
   ▼
Pincode.findOne({ code: pincode })
   │
   ├── invalid → 400
   │
   └── valid → estimatedDays
```

After the thunk succeeds:
```text
pincodeSlice.fulfilled
   ↓
state.value = validated pincode
state.estimatedDays = estimatedDays
sessionStorage.pincode = validated pincode
sessionStorage.estimatedDays = estimatedDays
```

### Pincode modal closing
The component has two closing mechanisms:
1. `useEffect` closes when `status === "success" && localPincode === pincode`.
2. `handleApplyPin()` calls `setShowPincode(false)` after the thunk promise settles.
3. Clicking outside the card closes it.
4. Clicking `Done` closes it.

Important implementation detail:
The slice uses the status value `"succeeded"`, not `"success"`. Therefore the success condition inside `Pincode.jsx`:
```text
status === "success"
```
does not match the current Redux fulfilled status:
```text
status = "succeeded"
```
The actual modal closure after Apply currently comes from the `.then(() => setShowPincode(false))` callback.

---

## Pincode Redux action — `pincodeActions.jsx`

Thunk:
```text
validatePincode(pincode)
```

API call:
```text
GET /pincode
```
with:
```text
headers: { pincode }
```

Axios also has a request interceptor that automatically supplies the stored pincode, session ID, and access token when applicable.

### Success condition
The thunk checks:
```text
response.status === 200 && response.data.estimatedDays
```

On success it calls:
```text
setPincode(pincode)
```
which stores the validated pincode in sessionStorage.

It returns:
```text
{
  pincode,
  estimatedDays
}
```

### Failure
The thunk rejects with:
```text
error.response?.data?.message || "Invalid Pincode"
```

---

## Pincode Redux slice — `pincodeSlice.js`

### Initial state
The slice initializes from sessionStorage:
```text
value = sessionStorage.pincode || "100001"
estimatedDays = sessionStorage.estimatedDays || 2
status = "idle"
error = null
```

### Pending
```text
status = "loading"
```

### Fulfilled
```text
status = "succeeded"
value = action.payload.pincode
estimatedDays = action.payload.estimatedDays
error = null
```

It also writes:
```text
sessionStorage.pincode
sessionStorage.estimatedDays
```

### Rejected
```text
status = "failed"
error = action.payload
```

It removes:
```text
sessionStorage.pincode
sessionStorage.estimatedDays
```

and resets Redux to:
```text
value = "100001"
estimatedDays = 2
```

---

# COMPLETE PINCODE FLOW

```text
                    ┌────────────────────────┐
                    │       Header.jsx       │
                    │                        │
                    │ User clicks delivery   │
                    │ pincode/location area  │
                    └───────────┬────────────┘
                                │
                                │ setShowPincode(true)
                                ▼
                    ┌────────────────────────┐
                    │      Pincode.jsx       │
                    │                        │
                    │ Enter/change pincode   │
                    │ Validate 6 digits      │
                    └───────────┬────────────┘
                                │
                                │ dispatch(validatePincode())
                                ▼
                 ┌──────────────────────────────┐
                 │    pincodeActions.jsx        │
                 │                              │
                 │ GET /pincode                 │
                 │ header: pincode              │
                 └──────────────┬───────────────┘
                                │
                                ▼
                    ┌────────────────────────┐
                    │      Axios API         │
                    │      interceptor       │
                    │                        │
                    │ + session-id           │
                    │ + pincode              │
                    │ + Authorization        │
                    └───────────┬────────────┘
                                │
                                ▼
                    ┌────────────────────────┐
                    │ Backend /pincode       │
                    │                        │
                    │ validateUser           │
                    │        ↓               │
                    │ checkPincode           │
                    │        ↓               │
                    │ Pincode.findOne()      │
                    └───────────┬────────────┘
                                │
                    ┌───────────┴───────────┐
                    │                       │
                 invalid                  valid
                    │                       │
                 HTTP 400               HTTP 200
                    │                       │
                    │                  estimatedDays
                    ▼                       │
             Redux rejected                ▼
                    │             pincodeSlice fulfilled
                    │                       │
                    │              ┌────────┴─────────┐
                    │              │                  │
                    │         Redux state       sessionStorage
                    │         pincode            pincode
                    │         estimatedDays      estimatedDays
                    │              │                  │
                    └──────────────┴──────────────────┘
                                           │
                                           ▼
                              Axios future requests
                                           │
                              ┌────────────┴────────────┐
                              │                         │
                         Product APIs              Cart APIs
                              │                         │
                         req.headers.pincode      req.headers.pincode
                              │                         │
                              ▼                         ▼
                         Pincode config          Pincode config
                         controls availability   controls shipping,
                         / shelf life            extra weight, tax
```

---

# WHAT THE PINCODE CONTROLS

The same Pincode database record is used for several independent business rules.

| Pincode field | Current role |
|---|---|
| `code` | Identifies the delivery pincode |
| `shelfLife` | Minimum shelf-life requirement used when determining product availability |
| `shippingCharge` | Base shipping charge used by cart calculation |
| `estimatedDays` | Estimated delivery time returned to frontend |
| `extraCostPerKg` | Extra shipping cost used by cart calculation |
| `tax` | Tax percentage used by cart calculation |

The backend Cart controller currently reads these values directly from `Pincode` rather than storing a Sequelize association between Cart and Pincode.

---

# PINCODE + PRODUCT AVAILABILITY

Product listing receives the pincode automatically through Axios.

Backend `getProducts`:
```text
req.headers.pincode
        ↓
Pincode.findOne({ code: pincode })
        ↓
for every Product:
product.shelfLife >= pincodeData.shelfLife
        ↓
product.available
```

Important: the current `ProductCard.jsx` does not use this `available` property to disable Add to Cart or quantity controls. The backend product listing calculates availability, but the supplied frontend ProductCard currently ignores it.

---

# PINCODE + CART

Cart operations also receive the pincode through Axios.

Current documented cart calculation:
```text
CartItem quantities + weights
          ↓
     totalWeight
          ↓
extraWeightCharge = extraCostPerKg × totalWeight
          ↓
shippingCharge = base shippingCharge + extraWeightCharge
          ↓
totalCost = sum(item.totalCost)
          ↓
taxAmount = totalCost × tax / 100
          ↓
finalTotal = totalCost + taxAmount + shippingCharge
```

The current active formula is the direct `extraCostPerKg * totalWeight` calculation. The previously documented `>5kg` threshold formula is commented/non-active and is not part of the current active logic.

---

# COMPLETE FRONTEND PINCODE STORAGE FLOW

There are currently two layers of storage:

```text
                 Valid pincode
                       │
              pincodeActions.jsx
                       │
                 setPincode()
                       │
                       ▼
              sessionStorage.pincode
                       │
                       ├──────────────► Axios getPincode()
                       │                         │
                       │                         ▼
                       │                  Request header
                       │                    pincode: XXXXX
                       │
                       └──────────────► pincodeSlice initialState
                                                  │
                                                  ▼
                                           Redux state.pincode
                                                  │
                                                  ▼
                                               Header
```

`pincodeSlice.fulfilled` also writes the same values into sessionStorage, so the pincode is redundantly persisted by both `pincodeActions.jsx` through `setPincode()` and the fulfilled Redux reducer.

---

# PROJECT CONTEXT STATUS — PINCODE DOMAIN

The pincode domain is now sufficiently documented end-to-end from UI → Redux → Axios → backend → database → Product/Cart business rules.

Known pincode files supplied:
- `Pincode.jsx`
- `pincodeActions.jsx`
- `pincodeSlice.js`
- pincode controller
- Pincode model
- pincode route was previously documented
- Axios utility
- Header/Layout integration

No additional pincode-specific frontend file is required for understanding the current pincode flow.

# PROJECT CONTEXT STATUS — OVERALL

The project context now contains the supplied authentication/session flow, product domain, pincode domain, frontend product/search/admin flow, and cart business rules.

The following files were explicitly identified in the earlier context as still useful for complete database/route-level verification if the user later wants a full code-accurate architecture audit:
- `cartRoutes.js`
- `models/index.js`
- `Cart` model
- `CartItem` model
- `Address` model
- `Order` model
- any other models not yet supplied

These are NOT required to understand the pincode flow itself. They would only be needed to claim that every Sequelize association, every route wiring detail, and the complete order/address database lifecycle has been verified from source code.

# END UPDATED CONTEXT


---

# Working Agreement / Context Maintenance

## Accuracy Rule
- Never assume missing project code or behavior.
- If the available project context does not prove something, explicitly say it is unknown.
- Ask the user for the specific file, function, route, model, migration, frontend component, or other context needed to verify it.
- Clearly distinguish:
  - CONFIRMED: directly supported by provided project code/context.
  - INFERENCE: a reasonable conclusion based on the available code, but not directly verified.
  - UNKNOWN: cannot be determined without additional project context.
  - SUGGESTION: recommended improvement rather than a statement about current behavior.

## Context Maintenance
This document is the evolving project blueprint for the PERN e-commerce application.
When meaningful project changes are provided:
1. Incorporate the new confirmed behavior/code into this document.
2. Preserve important existing architecture and business rules unless the new code explicitly changes them.
3. Record important changes in the Change History section.
4. Do not silently invent missing files or implementation details.

## Recommended Repository Location
Keep this file inside the project repository at:

docs/project-context.md

Recommended structure:

docs/
  project-context.md

This file is documentation only; it does not need to be imported by the application.

## Change History
- 2026-08-15: Established this document as the evolving PERN project blueprint and accuracy/verification rules.


## Cart Page — Confirmed Frontend Behavior (2026-08-15)

### File / Component
`Cart` React component.

### Redux data consumed
The page reads these values from `state.cart`:
- `cartItems`
- `total`
- `tax`
- `shippingCharge`
- `grandTotal`

### Initial loading
On mount, the page dispatches:
- `fetchCartItems()`
- `fetchCartSummary()`

Therefore, the Cart page explicitly requests both the cart item list and the calculated cart summary when it mounts.

### Cart item identity
Each rendered cart item uses:

```text
productId + weight
```

as its React key:

```text
`${item.productId}-${item.weight}`
```

This confirms that the application treats different weights of the same product as distinct cart entries at the UI level.

### Quantity changes
Increase:
- Dispatches `updateCartItem`
- Sends `productId`, `weight`, and `quantity + 1`

Decrease:
- Only dispatches `updateCartItem` when quantity is greater than 1.
- There is no decrease-to-zero/remove behavior in this component.

### Remove item
The remove button opens a SweetAlert confirmation.
If confirmed:
- Dispatches `removeCartItem({ productId, weight })`
- Then immediately displays a success alert.

Important: from this component alone, it is NOT confirmed whether `removeCartItem` itself refreshes the cart items/summary. The relevant Redux action/controller must be provided before making that claim.

### Displayed item information
Each cart item displays:
- Product image
- Product name
- Weight
- Unit cost
- Quantity controls

Image URL is constructed as:

```text
http://localhost:8000/${item.image}
```

### Order Summary
The UI displays:
- Subtotal → `total`
- Tax → `tax`
- Shipping → `shippingCharge`
- Final Total → `grandTotal`

The Checkout button currently has no `onClick` handler in this component. Therefore, based on the supplied code, it is currently UI-only and does not trigger a checkout flow.

### Empty cart
When `cartItems.length === 0`, the page displays:
- Empty-cart illustration
- Empty-cart message
- Link to `/product-listing`

### Important verification gaps
The Cart component does NOT reveal:
- How `fetchCartSummary()` calculates `total`, `tax`, `shippingCharge`, or `grandTotal`
- Whether shipping uses `Pincode.shippingCharge`
- Whether tax uses `Pincode.tax`
- Whether `extraCostPerKg` is used in cart calculations
- Whether shelf-life/availability is checked before adding or during checkout
- Whether cart mutations automatically refresh summary values
- The backend Cart/CartItem models or controllers
- The checkout/payment implementation

To answer those questions accurately, request the relevant cart action/controller/model/service files rather than assuming their implementation.

### Current cart architecture — confirmed
```text
Cart Page
   │
   ├── fetchCartItems()
   │       └── gets cart item data
   │
   ├── fetchCartSummary()
   │       └── gets summary values
   │
   ├── updateCartItem()
   │       └── quantity changes
   │
   └── removeCartItem()
           └── removes product + weight combination

Redux state
   ├── cartItems
   ├── total
   ├── tax
   ├── shippingCharge
   └── grandTotal
```

### Related business-rule context
The previously supplied `Pincode` model contains:
- `code`
- `shelfLife`
- `shippingCharge`
- `estimatedDays`
- `extraCostPerKg`
- `tax`

The supplied product listing controller uses the selected pincode's `shelfLife` to determine product availability:

```text
product.shelfLife >= pincodeData.shelfLife
```

However, the Cart page itself does not perform this availability calculation.

---

## Change History
- 2026-08-15: Added confirmed Cart page frontend behavior, Redux dependencies, summary fields, quantity/removal behavior, checkout-button status, and verification gaps.


---

# CONTEXT CORRECTION — CART BACKEND WAS ALREADY PROVIDED

## Important correction to previous documentation
The earlier Cart-page section incorrectly listed the Cart backend/controller/model as still missing.

I re-checked the previously supplied project-context snapshots and found that the Cart backend and database models were already documented.

**Do NOT ask the user to provide the Cart controller/models again.**

### Cart routes already known

```text
GET    /cart/
    → validateUser
    → getCartItems

POST   /cart/add
    → validateUser
    → addToCart

PUT    /cart/update/:productId
    → validateUser
    → updateCartItem

PUT    /cart/remove/:productId
    → validateUser
    → removeCartItem

GET    /cart/summary
    → validateUser
    → getCartSummary
```

### Cart controller already known

The supplied Cart controller imports:

```text
Product
ProductCost
Pincode
Cart
CartItem
```

All cart operations use `req.userId`, populated by `validateUser`.

#### addToCart
Confirmed flow:

```text
productId + weight + quantity + pincode
                │
                ▼
       validate Product
                │
                ▼
       validate ProductCost
                │
                ▼
        validate Pincode
                │
                ▼
        find/create Cart
                │
                ▼
   find active CartItem
        │              │
     exists          missing
        │              │
 quantity += qty    create snapshot
        │              │
        └──────┬───────┘
               ▼
       recalculate totals
               │
               ▼
          save Cart
```

The active calculation is:

```text
totalWeight
  = Σ(quantity × weight)

extraWeightCharge
  = pincode.extraCostPerKg × totalWeight

shippingCharge
  = pincode.shippingCharge + extraWeightCharge

totalCost
  = Σ(CartItem.totalCost)

taxAmount
  = totalCost × pincode.tax / 100

finalTotal
  = totalCost + taxAmount + shippingCharge
```

### The old >5kg logic
The Cart controller has older commented-out logic involving a `>5kg` threshold.

That code is NOT active.

Current behavior is:

```text
extraWeightCharge = extraCostPerKg × totalWeight
```

There is currently **no active 5kg threshold**.

### updateCartItem
Confirmed:

```text
productId + weight + quantity
          │
          ▼
find user's Cart
          │
          ▼
find active CartItem
          │
          ▼
find ProductCost + Pincode
          │
          ▼
update quantity
          │
          ▼
recalculate:
  totalWeight
  extraWeightCharge
  shippingCharge
  totalCost
  tax
  finalTotal
          │
          ▼
save Cart
```

Quantity must be >= 1.

### removeCartItem
Confirmed:

```text
find CartItem
    ↓
isActive = false
    ↓
recalculate remaining active items
    ↓
recalculate Cart totals
    ↓
if no active items:
    totals = 0
    ↓
save Cart
```

Removal is therefore a **soft delete** at the CartItem level.

### getCartItems
Confirmed:
- Finds the Cart for `req.userId`.
- If no Cart exists, returns `{ cartItems: [] }`.
- Returns active CartItems.

### getCartSummary
Confirmed:
- Finds the Cart for `req.userId`.
- If there is no Cart or no active CartItems, returns an empty response.
- Otherwise returns the Cart and active CartItems.

---

# CART DATABASE MODELS — ALREADY KNOWN

## Cart

Fields:

```text
id
userId
totalCost
totalWeight
costForWeight
shippingCharge
tax
finalTotal
isActive
createdAt
updatedAt
```

`userId` references the User.

Known association:

```text
Cart.belongsTo(User)
```

The User model also has `User.hasMany(Cart)`.

## CartItem

Fields:

```text
id
cartId
productId
name
image
slug
description
category
shelfLife
quantity
cost
totalCost
weight
isActive
```

Known association:

```text
CartItem.belongsTo(Cart)
```

Known lifecycle hook:

```text
beforeSave:
    totalCost = cost × quantity
```

CartItem stores a snapshot of product information such as:

```text
name
image
slug
description
category
shelfLife
cost
weight
```

The database has `cartId → Carts.id` and `productId → Products.id` foreign-key references.

The supplied CartItem model does not itself define an explicit `belongsTo(Product)` association.

---

# CART + CART PAGE — COMPLETE CURRENT MAP

```text
                         FRONTEND
                            │
                            ▼
                       Cart.jsx
                            │
             ┌──────────────┼──────────────┐
             │              │              │
             ▼              ▼              ▼
     fetchCartItems()  fetchCartSummary()  mutations
             │              │              │
             │              │       ┌──────┼─────────┐
             │              │       │      │         │
             │              │       ▼      ▼         ▼
             │              │     add    update    remove
             │              │
             └──────────────┴──────────────┘
                            │
                            ▼
                         Axios
                            │
                  ┌─────────┴─────────┐
                  │                   │
          session-id header     pincode header
                  │                   │
                  ▼                   ▼
             validateUser        Pincode lookup
                  │                   │
                  ▼                   │
              req.userId              │
                  │                   │
                  └─────────┬─────────┘
                            ▼
                     Cart Controller
                            │
             ┌──────────────┼──────────────┐
             ▼              ▼              ▼
           Cart          CartItem       Pincode
             │              │              │
             │              │              │
             └──────────────┼──────────────┘
                            ▼
                    calculate totals
                            │
                            ▼
                     PostgreSQL
```

## Cart summary mapping

The frontend `Cart.jsx` displays:

```text
state.cart.total
    ← backend Cart.totalCost

state.cart.tax
    ← backend Cart.tax

state.cart.shippingCharge
    ← backend Cart.shippingCharge

state.cart.grandTotal
    ← backend Cart.finalTotal
```

This mapping is now confirmed from the supplied Cart backend/model context.

## What remains unknown

The **backend calculation is known**.

The only Cart-specific frontend layer that has not been independently verified from source in the current searchable context is the exact implementation of:

```text
cartActions.jsx
cartSlice.js
```

Therefore:

- We know what the backend endpoints do.
- We know what the Cart page dispatches.
- We know the Cart database fields.
- We know the total calculation.
- We should only ask for `cartActions.jsx` / `cartSlice.js` if a question specifically depends on their exact Redux implementation.

Do not ask for the Cart controller, Cart model, or CartItem model again.

---

# PROJECT CONTEXT REVIEW STATUS — 2026-08-15

Already mapped sufficiently for normal project questions:

- Authentication/session flow
- User/session/JWT architecture
- Axios transport
- Pincode frontend/backend flow
- Product/ProductCost domain
- Product listing/search
- Admin product management
- ProductCard/cart interaction
- Cart backend routes
- Cart controller
- Cart model
- CartItem model
- Cart calculation rules
- Cart page UI
- Active shipping formula
- Inactive/commented >5kg formula

For future questions, first search/review the existing project context before asking the user for a file.

If the required implementation is already documented, use it.

If it is genuinely absent, state exactly what is missing and ask only for that specific file/context.

---

## Change History

- 2026-08-15: Re-verified existing project snapshots and corrected the Cart documentation so previously supplied Cart controller, routes, Cart model, and CartItem model are treated as known project context.
- 2026-08-15: Added complete Cart frontend → Redux → Axios → middleware → controller → model → PostgreSQL mapping.
