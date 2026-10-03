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

---

# ITERATION UPDATE — ADDRESS / CHECKOUT FLOW (2026-08-16)

## Address backend — confirmed

### Address route file
The supplied route file defines these protected endpoints:

```text
GET    /              → validateUser → getAddresses
POST   /addAddress    → validateUser → addAddress
PUT    /updateAddress/:addressId → validateUser → updateAddress
DELETE /deleteAddress/:addressId → validateUser → deleteAddress
```

The exact parent route mount (for example `/address`) is NOT confirmed from the supplied server/app entry file. Do not claim the final absolute URL until the route mounting file is reviewed.

### Address controller — confirmed

`addressController.js` currently implements:

- `addAddress`
  - reads `addressLine1`, `addressLine2`, `landmark`, `city`, `state`, `pincode` from `req.body`.
  - reads `userId` from `req.userId`.
  - requires `userId`.
  - creates an Address belonging to that user.
- `updateAddress`
  - reads `addressId` from `req.params`.
  - reads `userId` from `req.userId`.
  - finds the address using both `id` and `userId`.
  - updates the supplied request body fields.
- `deleteAddress`
  - reads `addressId` from `req.params`.
  - reads `userId` from `req.userId`.
  - deletes only an address belonging to that user.
- `getAddresses`
  - reads `userId` from `req.userId`.
  - returns all addresses belonging to that user.

### Address model — confirmed

Current fields supplied:

```text
id
addressLine1
addressLine2
landmark
city
state
pincode
userId
createdAt
updatedAt
```

`userId` is required and references `Users.id` with `onDelete: CASCADE`.

Association:

```text
Address.belongsTo(User, { foreignKey: 'userId', as: 'user', onDelete: 'CASCADE' })
```

The previously documented User model also has:

```text
User.hasMany(Address, { foreignKey: 'userId', as: 'addresses' })
```

### Address fields — recommendation, not current implementation

For a production ecommerce checkout, consider adding:

```text
fullName
phoneNumber
addressType    // Home / Work / Other
```

These fields are NOT currently present in the supplied Address model/controller. Do not implement them unless the user chooses to change the schema.

`isDefault` is optional future functionality and is not required for the first checkout-address version.

### Backend security improvement — recommendation

The current `updateAddress` uses:

```js
const updateFields = req.body;
await address.update(updateFields);
```

A safer implementation should whitelist editable address fields rather than allowing arbitrary request-body fields to be passed to Sequelize. This is a recommendation; the current implementation remains the source of truth until changed.

---

## Address frontend design — agreed direction

The planned checkout address page is:

```text
Cart
  │
  │ Proceed to Checkout
  ▼
Authentication check
  │
  ├── unauthenticated → Login
  │                         │
  │                         └── after successful login → Address Page
  │
  └── authenticated → Address Page
                           │
                           ├── Fetch user's addresses
                           │
                           ├── Existing address cards
                           │      ├── Edit
                           │      └── Delete
                           │
                           ├── Add New Address
                           │      └── modal/popup form
                           │
                           ├── Select exactly one address
                           │
                           └── Continue
                                  ↓
                            Order Summary page
                                  ↓
                               Payment
```

The order-summary and payment pages are intentionally deferred.

### Planned frontend files

```text
pages/
  address.jsx              // Address page/container

components/
  AddressCard.jsx          // Displays one saved address
  AddressFormModal.jsx     // Add/edit popup

redux/Actions/
  addressActions.jsx

redux/Slices/
  addressSlice.js
```

Exact folder casing/naming should follow the project's existing Redux structure if different.

### Address Redux responsibilities

Planned thunks:

```text
fetchAddresses()
addAddress(addressData)
updateAddress({ addressId, addressData })
deleteAddress(addressId)
```

Planned Redux state:

```text
addresses: []
selectedAddressId: null
status: 'idle'
error: null
```

The selected address is checkout UI/application state. It does not need to be persisted to the database merely because it is selected for the current checkout.

### Address page responsibilities

`Address.jsx` should:

1. Read authentication state from Redux.
2. Fetch addresses when the page loads for an authenticated user.
3. Display all returned addresses.
4. Track `selectedAddressId` locally or in the address slice.
5. Open the add/edit modal.
6. Pass the selected address into the edit modal.
7. Dispatch delete after user confirmation.
8. Refresh/update the Redux list after successful mutations.
9. Prevent Continue when no address is selected.
10. Navigate to the future order-summary route with the selected address ID/context.

### AddressCard responsibilities

`AddressCard.jsx` should only focus on presentation and card actions:

```text
┌────────────────────────────────────────┐
│ Address                         ✏️  🗑️ │
│                                        │
│ Address Line 1                         │
│ Address Line 2                         │
│ Landmark                               │
│ City, State - Pincode                  │
│                                        │
│ ○ Select this address                  │
└────────────────────────────────────────┘
```

It should receive callbacks for edit/delete/select instead of owning API logic.

### AddressFormModal responsibilities

The popup handles both add and edit modes.

Fields based on the CURRENT schema:

```text
addressLine1   required for useful delivery data
addressLine2   optional
landmark       optional
city           optional in current DB schema
state          optional in current DB schema
pincode        optional in current DB schema
```

The current backend model marks all address fields except `userId` as `allowNull: true`. Frontend validation can still require the fields that are operationally necessary for delivery; this is a UI/business-rule decision, not a current database constraint.

The modal should handle:

- field validation
- backend error display
- loading/disabled state
- add vs edit mode
- reset after successful save
- closing without losing the page's address list

---

## Checkout button — confirmed current state

The supplied Cart component currently renders a `Proceed to Checkout` button but has no `onClick` handler. Therefore it does not currently start checkout.

The desired future behavior is:

```text
Cart.jsx
   │
   │ click Proceed to Checkout
   ▼
user.isAuthenticated ?
   │
   ├── false → navigate('/login', { state: { from: '/address' } })
   │
   └── true  → navigate('/address')
```

The exact post-login redirect implementation is NOT yet confirmed because the actual `Login.jsx` component was not supplied in this iteration. The supplied `loginUser` thunk confirms that successful login sets the in-memory access token and Redux authentication state, but the component's navigation behavior remains unknown.

Do not implement or claim a specific post-login redirect mechanism until `Login.jsx` is reviewed.

---

## App/router — confirmed from supplied `App.jsx`

Current routes include:

```text
/
/product-listing
/login
/signup
/cart
/admin
/search-details/:query
```

There is currently NO `/address` route in the supplied `App.jsx`.

The app startup flow is:

```text
App mounts
  ↓
fetchUserProfile()
  ↓
wait for user.isInitialized
  ↓
fetchCartItems() when initialized
  ↓
render Routes
```

The future Address route should be added after the Address page is created.

---

## Cart Redux frontend — confirmed from supplied `cartSlice`

Current Cart Redux state:

```text
cartItems
 total
 tax
 shippingCharge
 grandTotal
 status
 error
```

Handled thunks include:

```text
fetchCartSummary
fetchCartItems
addToCart
updateCartItem
removeCartItem
```

The slice updates cart totals from API payloads after add/update/remove and replaces the cart item list when `fetchCartItems.fulfilled` runs.

This is sufficient to understand the Cart Redux state for the checkout-address work; do not ask for the Cart slice again unless a future question depends on some omitted action implementation.

---

## Checkout address API mapping — current confirmed route-level structure

Assuming the supplied Address router is mounted at `/address`, the frontend API mapping would be:

```text
GET    /address
POST   /address/addAddress
PUT    /address/updateAddress/:addressId
DELETE /address/deleteAddress/:addressId
```

**Important:** `/address` as the parent prefix is currently an assumption until the Express server/app route-mounting code is supplied.

Every endpoint is protected by `validateUser`, so the backend derives the owning user from `req.userId`; the frontend should NOT send `userId` in address payloads.

---

## Current checkout implementation status

```text
[CONFIRMED]
Cart page exists
Cart totals exist
User Redux authentication state exists
Address model exists
Address controller exists
Address protected routes exist
Cart → checkout button exists visually

[NOT YET IMPLEMENTED]
Cart checkout onClick
Login → Address redirect handling
Address React page
AddressCard component
AddressFormModal component
Address Redux actions
Address Redux slice
/address route in App.jsx
Order Summary page
Payment integration

[UNKNOWN — ASK ONLY WHEN NEEDED]
Express parent mount for address routes
Exact Login.jsx navigation implementation
```

---

## Next implementation step

Build the Address domain in this order:

```text
STEP 1  → addressActions.jsx + addressSlice.js
STEP 2  → AddressCard.jsx
STEP 3  → AddressFormModal.jsx
STEP 4  → Address.jsx
STEP 5  → add /address route in App.jsx
STEP 6  → connect Cart checkout button
STEP 7  → implement Login → Address redirect
```

For Step 7, `Login.jsx` is required to modify the existing navigation accurately.

For absolute Address API URLs, the Express server/app route mounting file is required unless `/address` is already confirmed elsewhere.

---

## Change History

- 2026-08-16: Added confirmed Address router, Address controller/model behavior, Address/User relationship, checkout-address UI plan, Cart Redux state, App routing state, and known/unknown checkout integration points.

---

# ITERATION UPDATE — SERVER ROUTING + ORDER/PAYMENT ARCHITECTURE (2026-08-16)

## Server entry — confirmed

The supplied Express server mounts the Address router at:

```text
/address
```

Therefore the Address API absolute paths are now CONFIRMED:

```text
GET    http://localhost:8000/address
POST   http://localhost:8000/address/addAddress
PUT    http://localhost:8000/address/updateAddress/:addressId
DELETE http://localhost:8000/address/deleteAddress/:addressId
```

The server also mounts:

```text
/products
/cart
/user
/address
/orders
/pincode
```

CORS is configured for `http://localhost:5173` with `credentials: true`.

The server uses `express.json()`, `cookieParser()`, and serves `uploads` statically.

---

## Redux store — confirmed

Current Redux store contains:

```text
state.products → productReducer
state.cart     → cartReducer
state.user     → userReducer
state.pincode  → pincodeReducer
```

An Address reducer has NOT yet been added.

Planned addition:

```text
state.address → addressReducer
```

---

# CHECKOUT FLOW — CURRENT TARGET ARCHITECTURE

The intended checkout journey is:

```text
                         CART PAGE
                            │
                            │ Proceed to Checkout
                            ▼
                  Is user authenticated?
                     /              \\
                   NO                YES
                   │                  │
                   ▼                  ▼
                 LOGIN             ADDRESS
                   │                  │
                   │                  ├── Existing addresses
                   │                  │      ├── Edit
                   │                  │      └── Delete
                   │                  │
                   │                  ├── Add new address
                   │                  │
                   │                  └── Select one address
                   │                         │
                   └─────────────────────────┘
                                             │
                                             ▼
                                      ORDER SUMMARY
                                             │
                                             ▼
                                       CREATE ORDER
                                             │
                                             ▼
                                    PAYMENT GATEWAY
                                             │
                              ┌──────────────┼──────────────┐
                              │              │              │
                           SUCCESS        FAILURE        CANCEL
                              │              │              │
                              ▼              ▼              ▼
                         PAID ORDER    PAYMENT_FAILED   PAYMENT_PENDING/
                                                        CANCELLED
```

The Address page is the CURRENT implementation target. The Order Summary and Payment pages are intentionally deferred.

---

# IMPORTANT DISTINCTION — ADDRESS VS ORDER

**Do NOT use the Address table as the permanent address stored on an order.**

The Address table represents reusable saved addresses. An Order should contain a snapshot of the shipping address used for that particular order.

Why?

A user may edit a saved address later. An old order must still show the address that was used when the order was placed.

Conceptually:

```text
User
 │
 ├── Address #1  ← reusable saved address
 ├── Address #2  ← reusable saved address
 │
 └── Orders
       │
       ├── Order #101
       │     └── shipping address snapshot
       │
       └── Order #102
             └── shipping address snapshot
```

---

# ORDER SHOULD BE A CHECKOUT SNAPSHOT

The same principle applies to cart products. CartItem is temporary shopping state. When an order is created, the order should capture the important information needed to preserve what the customer actually purchased.

```text
Cart
 │
 ├── Product A
 │    quantity = 2
 │    weight = 1kg
 │    cost = ₹500
 │
 └── Product B
      quantity = 1
      weight = 500g
      cost = ₹300
             │
             │ checkout
             ▼
          ORDER
             │
             ├── Order metadata
             ├── Order item snapshots
             ├── Shipping address snapshot
             ├── Price/tax/shipping snapshot
             └── Payment information
```

---

# RECOMMENDED ORDER DOMAIN — CONCEPTUAL DESIGN

The exact existing `Order` model has NOT been re-reviewed in this iteration, so the following is a **SUGGESTION**, not a description of the current schema.

A flexible ecommerce Order normally needs concepts similar to:

```text
Order
├── id
├── userId
├── orderNumber
├── subtotal
├── tax
├── shippingCharge
├── totalAmount
├── status
├── paymentStatus
├── paymentProvider
├── paymentOrderId
├── paymentTransactionId
├── shipping address snapshot
├── createdAt
└── updatedAt
```

The exact names/types should be decided after reviewing the existing Order model.

---

# RECOMMENDED ORDER ITEM DOMAIN

Again, this is a **SUGGESTION** until the existing Order/OrderItem models are reviewed.

A separate OrderItem table is preferable:

```text
Order
  │
  ├── OrderItem
  ├── OrderItem
  └── OrderItem
```

Conceptually:

```text
OrderItem
├── id
├── orderId
├── productId
├── productNameSnapshot
├── productImageSnapshot
├── weight
├── quantity
├── unitPrice
└── totalPrice
```

The important idea is that the order stores purchase-time values so future product-price changes cannot rewrite historical orders.

---

# PAYMENT-FRIENDLY ORDER LIFECYCLE

Payment should NOT be treated as simply `Click Pay → Order successful`.

Separate the **order state** from the **payment state**.

Conceptually:

```text
Checkout
   │
   ▼
Create Order
   │
   │ paymentStatus = PENDING
   │ orderStatus = PAYMENT_PENDING
   ▼
Create payment-provider order/session
   │
   ▼
Customer completes payment
   │
   ├── SUCCESS
   │      ↓
   │   verify payment
   │      ↓
   │   paymentStatus = PAID
   │   orderStatus = CONFIRMED
   │
   ├── FAILURE
   │      ↓
   │   paymentStatus = FAILED
   │   orderStatus = PAYMENT_FAILED
   │
   └── CANCELLED
          ↓
      paymentStatus = CANCELLED
      orderStatus = PAYMENT_CANCELLED
```

The exact payment provider has NOT been selected yet.

---

# PAYMENT FAILURE — IMPORTANT

A payment failure should NOT automatically mean that the order data disappears.

A safer architecture is:

```text
Order created
    ↓
Payment pending
    ↓
Payment attempt
    ↓
FAILED
    ↓
Keep order/payment attempt record
```

This gives the system the ability to retry payment without rebuilding the customer's cart from scratch.

A future implementation may use:

```text
Order
   │
   └── PaymentAttempt
          ├── provider
          ├── providerOrderId
          ├── providerPaymentId
          ├── status
          ├── amount
          └── timestamps
```

This is a **SUGGESTED** architecture, not an existing project table.

---

# DO NOT TRUST THE FRONTEND PAYMENT SUCCESS

For the eventual payment integration, the frontend should NOT be the final authority for payment success.

The eventual backend flow should conceptually be:

```text
Frontend
   │
   │ starts payment
   ▼
Payment Provider
   │
   │ result
   ▼
Backend verification/webhook
   │
   ├── verify payment
   ├── verify amount
   ├── verify order/payment IDs
   └── update database
```

Only after backend verification should the order become `PAID / CONFIRMED`.

The exact implementation depends on the payment gateway selected later.

---

# CART → ORDER DATA FLOW

The eventual checkout process should conceptually be:

```text
                 CART
                  │
                  │ selected address
                  ▼
             ORDER SUMMARY
                  │
                  │ user confirms
                  ▼
             CREATE ORDER
                  │
        ┌─────────┼─────────┐
        │         │         │
        ▼         ▼         ▼
     Items     Address    Totals
   snapshot   snapshot   snapshot
        │         │         │
        └─────────┼─────────┘
                  ▼
               ORDER
                  │
                  ▼
           Payment Pending
                  │
                  ▼
          Payment Provider
```

The Cart should remain the source of the current shopping basket. The Order becomes the permanent historical purchase record.

---

# WHEN SHOULD THE CART BE CLEARED?

A recommended approach is:

```text
Cart
  ↓
Create Order
  ↓
Payment Pending
  ↓
Payment SUCCESS
  ↓
Mark order paid/confirmed
  ↓
Clear active cart items
```

Do not blindly clear the cart merely because the user clicked the payment button. Otherwise a failed payment could force the customer to rebuild the cart.

The exact behavior should be decided when payment is implemented.

---

# PINCODE AND ORDER SNAPSHOT

The current pincode affects cart pricing. The active calculation is:

```text
totalWeight
    ↓
extraCostPerKg × totalWeight
    ↓
shippingCharge

subtotal
    +
tax
    +
shipping
    ↓
grandTotal
```

Because these values can depend on the selected delivery pincode, the eventual Order should preserve the final checkout-time values:

```text
Pincode configuration
       │
       ▼
Cart calculation
       │
       ▼
Order snapshot
       ├── subtotal
       ├── tax
       ├── shipping
       └── final total
```

---

# ADDRESS PAGE — IMPLEMENTATION STATUS

The backend is already available.

Current confirmed Address backend:

```text
GET    /address
POST   /address/addAddress
PUT    /address/updateAddress/:addressId
DELETE /address/deleteAddress/:addressId
```

All four routes use `validateUser`. The frontend therefore does NOT need to send `userId`; the backend obtains ownership from `req.userId`.

---

# ADDRESS PAGE IMPLEMENTATION PLAN

Build in this order:

```text
STEP 1
addressActions.jsx
addressSlice.js

        ↓

STEP 2
AddressCard.jsx

        ↓

STEP 3
AddressFormModal.jsx

        ↓

STEP 4
address.jsx

        ↓

STEP 5
Add /address route to App.jsx

        ↓

STEP 6
Connect Cart.jsx checkout button

        ↓

STEP 7
Review Login.jsx and implement
post-login redirect to Address
```

---

# CURRENT UNKNOWNs — DO NOT GUESS

Even though the project context is now substantially mapped, these items must still be verified before making code-specific claims:

```text
1. Exact existing Order model fields/associations
2. Exact existing Order controller implementation
3. Exact existing Order routes/controller behavior
4. Exact OrderItem model, if it exists
5. Exact Login.jsx navigation behavior
6. Exact addressActions/addressSlice implementation
   (they do not exist yet)
7. Exact payment gateway/provider to be selected
```

If a future question depends on one of these, ask for that specific file/context rather than guessing.

---

# WORKING RULE FOR FUTURE ITERATIONS

When new code is supplied:

```text
1. Search this project-context.md first.
2. Map the new code against existing architecture.
3. If already known, do NOT ask for it again.
4. If genuinely missing, ask only for the missing file.
5. Distinguish CONFIRMED / INFERENCE / UNKNOWN / SUGGESTION.
6. Update this document after meaningful project changes.
7. Provide the updated file for replacement when the user requests an iteration update.
```

---

## Change History

- 2026-08-16: Confirmed Express mounts Address routes at `/address`; absolute Address API paths are now verified.
- 2026-08-16: Confirmed Redux store currently contains product, cart, user, and pincode reducers; Address reducer is not yet present.
- 2026-08-16: Added checkout/order/payment architecture guidance while explicitly separating confirmed current implementation from suggested future design.
- 2026-08-16: Documented the distinction between reusable Address records and immutable order-time shipping-address snapshots.
- 2026-08-16: Documented payment-pending, payment-success, payment-failure, and retry-oriented architecture for future gateway integration.

# ITERATION UPDATE — CHECKOUT MENTAL MODEL: ADDRESS → DELIVERY VALIDATION → ORDER → PAYMENT
Date: 2026-08-20

## Current checkout goal
The immediate goal is NOT payment implementation yet. First build a reliable checkout flow up to the point where:

1. Cart checkout is clicked.
2. Authentication is verified.
3. User reaches the Address/Checkout page.
4. User selects a saved address or creates one.
5. The selected address pincode is validated against the current cart.
6. Cart pricing is recalculated for that delivery pincode.
7. Products whose shelf life cannot support the selected delivery pincode are identified.
8. User is prevented from continuing until all cart items are deliverable.
9. The final button changes from `Submit/Continue` to `Checkout` only after all checks pass.
10. A future payment gateway is then invoked.

The payment provider and exact gateway flow are NOT selected yet.

---

# IMPORTANT MENTAL MODEL — THERE ARE TWO PINCODES

The project now has to distinguish between:

### 1. Header / active browsing pincode
Stored in `sessionStorage.pincode` and automatically sent by Axios on every request:

```text
sessionStorage.pincode
        ↓
Axios interceptor
        ↓
request header: pincode
```

This is currently used by product/cart APIs.

### 2. Checkout delivery pincode
This is the pincode belonging to the address selected by the user on the checkout page.

These two values may be different.

Example:

```text
Header pincode = 520001
Selected address pincode = 500001
```

The checkout page must NOT blindly assume that the header pincode is the final delivery pincode.

The selected address pincode should become the source of truth for final checkout calculations.

---

# WHY THE SELECTED ADDRESS PINCODE MATTERS

The `Pincode` model currently contains:

```text
code
shelfLife
shippingCharge
estimatedDays
extraCostPerKg
tax
```

These values are delivery-location-specific configuration.

Current documented roles:

```text
Pincode
 ├── shelfLife
 ├── shippingCharge
 ├── estimatedDays
 ├── extraCostPerKg
 └── tax
```

The cart calculation currently uses pincode configuration for:

```text
totalWeight
    ↓
extraCostPerKg × totalWeight
    ↓
shipping charge

subtotal
 + tax
 + shipping
    ↓
grand total
```

Therefore, if the user changes the delivery pincode during checkout, the cart summary may legitimately change.

---

# CHECKOUT PAGE — PROPOSED UI MENTAL MODEL

The proposed page can be split into two major sections:

```text
┌─────────────────────────────────────────────────────────────┐
│                     CHECKOUT / ADDRESS                      │
├──────────────────────────────┬──────────────────────────────┤
│                              │                              │
│       DELIVERY ADDRESS       │        ORDER SUMMARY         │
│                              │                              │
│  ○ Home address              │  Products                    │
│    520001                    │  Subtotal                    │
│    Edit   Delete             │  Tax                         │
│                              │  Shipping                    │
│  ○ Work address              │  Grand Total                 │
│    500001                    │                              │
│    Edit   Delete             │                              │
│                              │                              │
│  + Add New Address           │                              │
│                              │                              │
│  [Submit / Validate]         │                              │
│                              │                              │
└──────────────────────────────┴──────────────────────────────┘
```

After validation succeeds:

```text
[Submit / Validate]
        ↓
all checkout checks passed
        ↓
[Checkout / Pay]
```

The exact visual implementation can use Tailwind, MUI and the project's existing animation/icon libraries.

---

# ADDRESS SELECTION FLOW

```text
User opens checkout
        ↓
Fetch addresses
        ↓
Display address cards
        ↓
User selects address
        ↓
Read selectedAddress.pincode
        ↓
Validate delivery pincode
        ↓
Recalculate cart for selected pincode
        ↓
Check every cart item's shelf life
        ↓
 ┌───────────────────────────────┐
 │ Are ALL items deliverable?    │
 └───────────────┬───────────────┘
                 │
        ┌────────┴────────┐
        │                 │
       YES               NO
        │                 │
        ▼                 ▼
Enable checkout       Block checkout
button                and explain which
                      cart items fail
```

---

# SHELF-LIFE CHECK — IMPORTANT

The current product availability rule documented for product listing is:

```text
product.shelfLife >= pincodeData.shelfLife
```

This means the delivery location's required shelf-life must be supported by the product.

For checkout, the same business rule should be applied to EVERY item in the cart.

Conceptually:

```text
Selected address pincode
        ↓
Pincode.findOne(code)
        ↓
required shelf life
        ↓
compare with every CartItem/Product shelfLife
```

Example:

```text
Selected pincode requires: 3 days

Cart:
  Kaju Sweet       shelfLife = 7 days   ✓
  Mysore Pak       shelfLife = 5 days   ✓
  Fresh Product    shelfLife = 2 days   ✗
```

Checkout must be blocked because one item cannot safely satisfy the selected delivery location's requirement.

The UI should clearly tell the user which product(s) cause the problem and provide a path such as:

```text
This address cannot be used because:
Fresh Product → shelf life 2 days
Delivery requirement → 3 days

Please remove the item or choose another delivery address.
```

Do NOT silently remove cart items.

---

# IMPORTANT: DO NOT TRUST FRONTEND VALIDATION

The frontend may perform checks for good UX, but the backend must perform the final validation again.

Correct mental model:

```text
Frontend validation
        ↓
fast UX feedback
        ↓
Backend validation
        ↓
actual authority
```

This is especially important because the cart, pincode configuration, product data and prices can change between requests.

The backend should re-check the selected address and cart before creating/finalizing an order.

---

# RECOMMENDED CHECKOUT VALIDATION ENDPOINT

A clean future design is to create a dedicated backend checkout-validation endpoint rather than trying to make the frontend reproduce every pricing rule.

Conceptually:

```text
POST /orders/validate-checkout
```

Request:

```json
{
  "addressId": 123
}
```

The backend would:

```text
1. Authenticate user
2. Find address belonging to user
3. Read address.pincode
4. Find Pincode configuration
5. Load user's current cart
6. Validate cart is not empty
7. Validate every cart item/product
8. Validate shelf-life compatibility
9. Recalculate subtotal
10. Recalculate tax
11. Recalculate shipping
12. Calculate final total
13. Return a checkout validation result
```

Example conceptual response:

```json
{
  "valid": true,
  "address": { "id": 123, "pincode": "500001" },
  "cart": {
    "subtotal": 1000,
    "tax": 50,
    "shipping": 80,
    "grandTotal": 1130
  },
  "issues": []
}
```

Failure example:

```json
{
  "valid": false,
  "issues": [
    {
      "productId": 10,
      "productName": "Fresh Product",
      "reason": "Product shelf life is insufficient for this delivery location"
    }
  ]
}
```

This endpoint is a DESIGN RECOMMENDATION, not an existing confirmed endpoint.

---

# DO NOT CHANGE THE GLOBAL HEADER PINCODE JUST BECAUSE AN ADDRESS IS SELECTED

Recommended behavior for the first implementation:

```text
Header pincode
    ↓
continues representing the user's browsing/location context

Selected address pincode
    ↓
represents the checkout delivery destination
```

Do not automatically overwrite `sessionStorage.pincode` when the user selects an address unless we intentionally decide that the application's global pincode should always follow the delivery address.

For checkout, it is cleaner to explicitly send the selected address/delivery pincode to the checkout validation/calculation backend logic.

If later the product wants the header to follow the selected address, that can be designed separately.

---

# CART SUMMARY ON CHECKOUT PAGE

The cart summary should not merely reuse old values from the Cart page if the delivery pincode changes.

Mental model:

```text
Cart page
  ↓
current pincode calculation
  ↓
checkout page
  ↓
select address
  ↓
selected address pincode
  ↓
new backend calculation
  ↓
Redux cart/checkout state updated
  ↓
summary re-renders
```

Recommended separation:

```text
Cart state
    = actual shopping cart

Checkout state
    = selected address + validation + checkout-time calculation
```

Avoid making the address selection permanently mutate the saved Address record or the user's cart just because the user is experimenting with addresses.

---

# CHECKOUT STATE — RECOMMENDED FRONTEND MENTAL MODEL

A future checkout slice can conceptually contain:

```text
selectedAddressId
selectedAddress
validationStatus
validationErrors
checkoutSummary
isCheckoutValid
```

For example:

```text
checkout
├── selectedAddressId
├── selectedAddress
├── status
│   ├── idle
│   ├── validating
│   ├── valid
│   └── invalid
├── issues[]
├── subtotal
├── tax
├── shippingCharge
├── grandTotal
└── error
```

This is a recommendation; `checkoutSlice` does not currently exist.

---

# SUBMIT BUTTON → CHECKOUT BUTTON

The proposed two-stage behavior is good.

### Initial state

```text
[Submit / Validate]
```

User selects an address and clicks Submit.

Backend validates:

```text
✓ User authenticated
✓ Address belongs to user
✓ Address pincode exists
✓ Cart is not empty
✓ Cart items still exist
✓ Product availability valid
✓ Shelf-life valid
✓ Prices recalculated
✓ Tax recalculated
✓ Shipping recalculated
✓ Grand total calculated
```

If any check fails:

```text
stay on address/checkout page
show errors
keep button as Submit / Validate
```

If everything passes:

```text
checkout state = valid
        ↓
[Checkout / Pay]
```

Important: the second button should still trigger a backend operation that revalidates critical data. Do not assume the previous validation is permanently valid.

---

# ORDER CREATION — IMPORTANT PAYMENT CONCEPT

Do NOT wait until payment succeeds to have the concept of an order.

Recommended lifecycle:

```text
Cart
  ↓
Checkout validation
  ↓
Create Order with payment status = PENDING
  ↓
Create OrderItems
  ↓
Create payment attempt / gateway order
  ↓
User pays
```

The exact gateway-specific implementation will depend on the provider.

---

# WHY CREATE AN ORDER BEFORE PAYMENT?

Because payment can fail, timeout, be cancelled, or be interrupted.

You need a database record representing what the customer attempted to purchase.

Conceptually:

```text
Order
├── who bought it
├── delivery address snapshot
├── products snapshot
├── quantities
├── prices
├── tax
├── shipping
├── grand total
├── order status
└── payment status
```

The order should preserve checkout-time values rather than depending on the current Address/Pincode/Product tables forever.

---

# ORDER SNAPSHOT PRINCIPLE

Reusable records can change:

```text
Address table
Product table
Pincode table
```

Historical orders must NOT change simply because those records change later.

Therefore an order should eventually contain snapshots of:

```text
Delivery address
Product name
Product price
Quantity
Weight/variant information
Tax
Shipping
Final total
Delivery pincode/configuration as required
```

Example:

```text
Address table today:
500001

Order created today:
shippingAddressPincode = 500001

User edits address tomorrow:
500002

Old order:
STILL 500001
```

This is essential for order history, customer support, refunds and payment reconciliation.

---

# RECOMMENDED FUTURE TABLE RELATIONSHIP

```text
User
 │
 ├────────── Address
 │
 ├────────── Cart
 │
 └────────── Order
                 │
                 ├──────── OrderItem ─────── Product
                 │
                 └──────── Payment
```

Optional later:

```text
Order
 │
 └──────── OrderStatusHistory
```

`OrderStatusHistory` is intentionally deferred for the current checkout milestone but is planned for future admin/order-management enhancement.

---

# PAYMENT — HIGH-LEVEL MENTAL MODEL

The application should NOT directly treat the browser's "payment successful" screen as proof of payment.

The safer architecture is:

```text
Frontend
   ↓
Backend creates Order (PENDING)
   ↓
Backend creates payment order/request with gateway
   ↓
Frontend opens gateway checkout UI
   ↓
Customer completes payment
   ↓
Gateway returns payment result
   ↓
Backend verifies payment
   ↓
Backend marks payment/order appropriately
```

The exact verification mechanism depends on the selected payment provider.

---

# PAYMENT SUCCESS

Conceptually:

```text
Gateway payment success
        ↓
Backend verifies gateway response/signature/status
        ↓
Payment = SUCCESS
        ↓
Order = CONFIRMED / PROCESSING
        ↓
Cart is cleared
        ↓
Customer sees order confirmation
```

The cart should be cleared only after the backend has accepted the successful payment result.

Do not clear the cart merely because the frontend opened the gateway or because a client-side callback says success.

---

# PAYMENT FAILURE

```text
Payment attempt
      ↓
Gateway failure
      ↓
Payment = FAILED
      ↓
Order remains identifiable as payment-failed/pending according to final status design
      ↓
Cart should remain available for retry
```

The user should be able to retry payment without rebuilding the cart from scratch.

This is why payment status and order status should be separate concepts.

---

# PAYMENT ABANDONMENT / TIMEOUT

Possible scenario:

```text
User clicks Checkout
        ↓
Gateway opens
        ↓
User closes browser
```

The backend may have:

```text
Order = PENDING
Payment = PENDING
```

Later, the application can reconcile the payment status using gateway webhooks/API verification.

Do not assume "no frontend response" means payment failed.

---

# PAYMENT TABLE — FUTURE DESIGN

A payment table is recommended rather than putting every gateway-specific field directly into Order.

Conceptual fields:

```text
id
orderId
provider
providerOrderId
providerPaymentId
amount
currency
status
failureReason
createdAt
updatedAt
```

Potential status values:

```text
PENDING
SUCCESS
FAILED
CANCELLED
REFUNDED
```

Exact values should be finalized when the payment provider is selected.

---

# ORDER STATUS VS PAYMENT STATUS

Keep them separate.

### Order status
Describes the business/order lifecycle:

```text
PENDING_PAYMENT
CONFIRMED
PROCESSING
SHIPPED
DELIVERED
CANCELLED
```

### Payment status
Describes the financial transaction:

```text
PENDING
SUCCESS
FAILED
REFUNDED
```

Example:

```text
Order status   = PENDING_PAYMENT
Payment status = FAILED
```

The customer can retry payment.

Another example:

```text
Order status   = PROCESSING
Payment status = SUCCESS
```

---

# ORDER STATUS HISTORY — FUTURE

When admin/order management is implemented:

```text
Order
  │
  └── OrderStatusHistory
       ├── orderId
       ├── oldStatus
       ├── newStatus
       ├── changedBy
       ├── reason
       └── createdAt
```

This is NOT required to finish the first checkout flow.

---

# COMPLETE CHECKOUT → PAYMENT MAP

```text
                         CART
                           │
                           │ Proceed to Checkout
                           ▼
                    Authentication
                     /             \
              not logged in       logged in
                   │                  │
                   ▼                  ▼
                 Login          Checkout Page
                   │                  │
                   └───────┬──────────┘
                           ▼
                    Fetch Addresses
                           │
                           ▼
                    Select Address
                           │
                           ▼
                 Address.pincode
                           │
                           ▼
                  Validate Pincode
                           │
                           ▼
                  Load Pincode config
                           │
             ┌─────────────┴──────────────┐
             │                            │
      Calculate prices             Check shelf life
             │                            │
             └─────────────┬──────────────┘
                           ▼
                    Validation result
                     /             \
                  invalid          valid
                    │                │
                    ▼                ▼
              Show problems     Checkout enabled
                    │                │
                    └───────┐        ▼
                            │   Create PENDING Order
                            │        │
                            │        ▼
                            │   Create OrderItems
                            │        │
                            │        ▼
                            │   Create payment request
                            │        │
                            │        ▼
                            │   Gateway UI
                            │        │
                            │    ┌───┴───────────┐
                            │    │               │
                            │  success         failure
                            │    │               │
                            │    ▼               ▼
                            │ Payment SUCCESS   Payment FAILED
                            │    │               │
                            │    ▼               ▼
                            │ Order CONFIRMED   Retry payment
                            │    │
                            │    ▼
                            │ Clear cart
                            │    │
                            │    ▼
                            │ Order confirmation
                            │
                            └── user fixes issue
```

---

# WHAT TO BUILD NOW — DO NOT JUMP TO PAYMENT YET

## Phase 1 — Address frontend

Build:

```text
frontend/src/redux/Actions/addressActions.jsx
frontend/src/redux/slices/addressSlice.js
frontend/src/components/AddressCard.jsx
frontend/src/components/AddressFormModal.jsx
frontend/src/pages/address.jsx
```

Then add:

```text
addressReducer → Redux store
/address → App.jsx
```

## Phase 2 — Checkout state

After the basic address CRUD UI works, create the checkout-specific state/logic for:

```text
selectedAddressId
selectedAddress
validation status
issues
checkout summary
```

## Phase 3 — Backend checkout validation

Create a dedicated validation/calculation endpoint after reviewing the exact current Cart controller/model and Product model implementation.

Do NOT duplicate the pricing formula blindly in the frontend.

## Phase 4 — Connect Cart → Checkout

Cart button behavior:

```text
Proceed to Checkout
        ↓
if !user.isAuthenticated
        ↓
/login
        ↓
after login
        ↓
/address
```

If authenticated:

```text
/address
```

The exact Login.jsx post-login navigation still needs to be verified before giving code-specific redirect changes.

## Phase 5 — Final order summary

Once address validation is stable:

```text
Address + validated cart
        ↓
Order Summary
```

This page should display the final delivery address, products, quantities, subtotal, tax, shipping and final total.

## Phase 6 — Payment integration

Only after the order/checkout model is stable should the gateway be introduced.

---

# VERY IMPORTANT: WHAT MUST BE VERIFIED BEFORE ORDER CODE

The project context currently confirms that Order-related architecture has been discussed, but exact current implementation must be checked before modifying it.

Before writing order/payment code, verify the actual:

```text
Order model
OrderItem model
Order controller
Order routes
Cart model
Cart controller
Product model
Product/ProductCost relationship
```

If any of these are not in the context/file, ask for that exact file instead of guessing.

---

# CURRENT PINCODE MODEL — CONFIRMED FROM LATEST USER CODE

```js
Pincode.init({
  code: DataTypes.STRING,
  shelfLife: DataTypes.INTEGER,
  shippingCharge: DataTypes.FLOAT,
  estimatedDays: DataTypes.INTEGER,
  extraCostPerKg: DataTypes.FLOAT,
  tax: DataTypes.FLOAT
}, {
  sequelize,
  modelName: 'Pincode',
});
```

No additional fields were supplied in the latest code.

---

# CURRENT ADDRESS MODEL — LATEST CONFIRMED STATE

Address now contains:

```text
id
fullName
phoneNumber
addressLine1
addressLine2
landmark
city
state
pincode
addressType
isDefault
userId
createdAt
updatedAt
```

Current enum:

```text
addressType = HOME | WORK | OTHER
```

`isDefault` is a boolean with default `false`.

Address belongs to User through `userId`.

---

# CURRENT ADDRESS BACKEND — CONFIRMED

Routes:

```text
GET    /address
POST   /address/addAddress
PUT    /address/updateAddress/:addressId
DELETE /address/deleteAddress/:addressId
```

All are protected by `validateUser`.

The current controller validates:

```text
user authentication
required address fields
Indian phone number format
6-digit pincode format
ownership during update/delete
```

The controller whitelists editable fields.

Current address backend is considered complete for CRUD unless a new requirement appears.

---

# ARCHITECTURAL RULE FOR THIS PROJECT

Whenever checkout data is recalculated:

```text
Frontend request
      ↓
Backend reads authoritative DB data
      ↓
Backend calculates
      ↓
Frontend displays result
```

Do not make the frontend the source of truth for:

```text
price
shipping
tax
shelf-life eligibility
payment success
final order amount
```

Frontend can calculate/display optimistically, but backend must verify before order/payment completion.

---

# CHANGE HISTORY

- 2026-08-20: Address model expanded to include `fullName`, `phoneNumber`, `addressType`, and `isDefault`.
- 2026-08-20: Address CRUD backend finalized with validation and update-field whitelist.
- 2026-08-20: Added checkout mental model distinguishing global/header pincode from selected-address delivery pincode.
- 2026-08-20: Added selected-address pincode → pincode configuration → cart recalculation → shelf-life validation flow.
- 2026-08-20: Added checkout validation endpoint as a future design recommendation; it is not currently implemented.
- 2026-08-20: Added Submit/Validate → Checkout/Pay state transition design.
- 2026-08-20: Added order-before-payment, payment status, order status, payment failure/retry, and webhook/reconciliation mental models.
- 2026-08-20: Confirmed OrderStatusHistory is intentionally deferred until admin/order-management enhancement.
- 2026-08-20: Confirmed payment gateway/provider has not yet been selected.

# ITERATION UPDATE — CHECKOUT PAGE / PINCODE / ADDRESS UX (2026-09-07)

## User's clarified checkout UX

The user clarified that the application should distinguish between:

1. The existing Cart page, which contains:
   - cart item list
   - cart summary
   - current header/browsing pincode
2. A separate checkout page/view, which keeps the summary section but replaces the cart-item area with delivery-address selection.
3. A separate Address management page, where the user can freely add, edit, delete, and manage saved addresses.

Recommended route/UX interpretation:

```text
Cart page
├── Cart Items
└── Cart Summary
      ↓
Proceed to Checkout
      ↓
Checkout page
├── Delivery Address section
│   ├── saved AddressCard list
│   ├── default address selected automatically when available
│   ├── Add Address action
│   └── change/select another address
└── Cart Summary
```

The Address management page remains separate:

```text
Address management page
├── list all saved addresses
├── add
├── edit
└── delete
```

The checkout page should reuse `AddressCard` presentation where practical, but it should not become the full address-management screen.

## PINCODE ARCHITECTURE — CONFIRMED DIRECTION

The project should treat the two pincode concepts differently:

```text
Global/Header Pincode
= browsing/location context
= used by existing Product/Cart APIs before checkout

Selected Address Pincode
= actual checkout delivery destination
= authoritative pincode for checkout validation/recalculation
```

Do NOT automatically overwrite `sessionStorage.pincode` merely because a saved address is selected during checkout.

This is a good architecture for this project because the header pincode can remain a convenient browsing estimate while checkout uses the actual delivery destination.

Real-world ecommerce checkout systems follow the same broad principle: shipping address/delivery destination is used to determine delivery options/rates and can change checkout totals. Shopify's current checkout documentation, for example, treats shipping address and delivery/shipping calculation as checkout concerns, and its delivery data is calculated after sufficient address information is available. This supports the architectural direction above. (External reference: Shopify developer documentation.)

## CHECKOUT FLOW — NEW CONFIRMED UX

### Case A — User has saved addresses and a default address

```text
Cart
  ↓
Proceed to Checkout
  ↓
Checkout page loads
  ↓
Fetch saved addresses if not already loaded
  ↓
Find address where isDefault === true
  ↓
Select that address
  ↓
Immediately validate/recalculate checkout using selected address.pincode
  ↓
Backend checks cart + destination + pincode rules
  ↓
┌───────────────────────────────┐
│ Valid                         │
│ → update checkout summary     │
│ → allow final checkout action │
└───────────────────────────────┘

OR

┌──────────────────────────────────────┐
│ Invalid / unavailable cart item      │
│ → show clear error/issues            │
│ → keep cart items intact             │
│ → block final checkout action        │
└──────────────────────────────────────┘
```

### Case B — User has addresses but no default address

```text
Checkout page
  ↓
Show saved addresses
  ↓
No address selected initially
  ↓
User selects one
  ↓
Validate/recalculate checkout for that address
```

### Case C — User has no addresses

```text
Checkout page
  ↓
Address section is empty
  ↓
Show prominent "Add Address" action
  ↓
User can:
  A. navigate to Address management page and add one
  OR
  B. use an inline/modal address form
```

For the first implementation, either is technically valid. Prefer a small inline/modal form if the UX should remain fast; prefer navigation if the existing Address page is intended to be the complete address-management experience. The exact choice should be made when the checkout UI is implemented.

## CHECKOUT SUMMARY RULE

The existing Cart summary is currently calculated using the global/header pincode because cart APIs receive the pincode automatically through Axios.

That summary is acceptable as a **pre-checkout estimate**.

Once checkout begins and a delivery address is known, the checkout summary must be recalculated using the selected address's pincode.

Therefore:

```text
Cart Summary before checkout
    ↓
uses current/header pincode

Checkout Summary after address selection
    ↓
uses selected address pincode
    ↓
backend recalculates authoritative totals
```

Do not simply copy the old Cart summary values into checkout and assume they remain correct when the destination changes.

## CHECKOUT VALIDATION BEHAVIOR

When the default address is automatically selected on checkout entry, the frontend should trigger checkout validation/recalculation immediately.

Recommended future endpoint remains:

```text
POST /orders/validate-checkout
```

Request:

```json
{
  "addressId": 123
}
```

The backend should:

1. authenticate the user
2. verify the address belongs to that user
3. read `address.pincode`
4. find the corresponding Pincode configuration
5. load the active cart
6. validate every cart item
7. validate shelf-life compatibility
8. recalculate subtotal
9. recalculate tax
10. recalculate shipping
11. calculate final total
12. return the checkout result/issues

This endpoint is still a DESIGN RECOMMENDATION and is NOT currently implemented.

## UNAVAILABLE ITEMS — REQUIRED UX

If the selected address pincode makes one or more cart items unavailable:

```text
Checkout validation
       ↓
Unavailable item(s)
       ↓
Show which item(s) are unavailable and why
       ↓
Block final checkout
       ↓
Allow user to:
- remove/change the affected cart item
- choose another saved address
- add/select another address
```

Do NOT silently remove unavailable cart items.

The cart should remain unchanged until the user explicitly modifies it.

## IMPORTANT STATE SEPARATION

Keep these concepts separate:

```text
Cart state
= actual cart items + current cart totals

Address state
= saved addresses + CRUD state

Checkout state
= selected address + checkout validation status + checkout-time summary/issues
```

Do not store `selectedAddressId` in the Cart database merely because the user selected it for the current checkout.

Recommended conceptual checkout state:

```text
checkout:
  selectedAddressId
  selectedAddress
  checkoutSummary
  issues
  status
  validated
```

If the selected address changes, checkout validation becomes stale and must be run again.

If cart contents change after validation, checkout validation also becomes stale and must be run again.

## CART VS CHECKOUT PAGE NAMING

Recommendation:

```text
/cart
  → shopping cart page
  → cart items + current summary

/checkout
  → checkout page
  → selected delivery address + recalculated summary

/address
  → address management page
  → add/edit/delete saved addresses
```

This is preferable to turning `/cart` into two unrelated page modes because it keeps browser navigation, page responsibilities, and state boundaries clearer.

The checkout page can still visually reuse the Cart summary component so the user experiences it as the same summary panel.

## DEFAULT ADDRESS RULE

`isDefault` means:

> the address automatically selected when checkout starts.

It does NOT mean:

> the pincode used globally by the header.

Example:

```text
Header pincode:       520001
Default address:      500001

Checkout opens
    ↓
500001 is selected
    ↓
Checkout recalculates for 500001
```

This is valid and expected.

## CURRENT ADDRESS BACKEND UPDATE

The latest supplied Address controller now explicitly supports:

```text
ADDRESS_FIELDS:
- fullName
- phoneNumber
- addressLine1
- addressLine2
- landmark
- city
- state
- pincode
- addressType
- isDefault
```

It also currently implements:

- default-address uniqueness behavior per user when setting an address as default
- automatic promotion of another address when the default address is deleted
- address ordering with default addresses first, then newest addresses
- Indian phone validation
- six-digit pincode validation
- ownership checks during update/delete

Therefore `addressType` and `isDefault` ARE now part of the confirmed frontend address form requirements.

## PINCODE CONSISTENCY CONSIDERATION

Current Cart APIs use the global/header pincode for shipping and tax calculations.

Therefore, before checkout, changing the header pincode can make an already displayed Cart summary stale until another cart calculation occurs.

This is acceptable as an initial implementation only if checkout always performs an authoritative recalculation before final submission.

Future UX improvement:

```text
Header pincode changes
      ↓
refresh/recalculate affected cart data
      ↓
refresh product availability where appropriate
```

This should be implemented deliberately rather than by silently changing the meaning of the current pincode state.

## CURRENT IMPLEMENTATION STATUS AFTER THIS DECISION

Confirmed:
- Address CRUD backend exists.
- `addressType` and `isDefault` are supported by the latest controller.
- Cart summary currently depends on global/header pincode.
- Header pincode is stored in sessionStorage and automatically attached by Axios.
- Checkout should use selected address pincode for authoritative recalculation.
- Default address should be auto-selected when checkout opens.
- Checkout validation should immediately run after default-address selection.
- Unavailable cart items should block checkout and remain in the cart until the user changes/removes them.
- Address management and checkout address selection are separate responsibilities.

Not yet implemented:
- frontend `addressActions.jsx`
- frontend `addressSlice.jsx`
- `AddressCard.jsx`
- `AddressFormModal.jsx`
- Address management page
- Checkout page
- checkout Redux state/slice
- `/checkout` route
- Cart → Checkout navigation
- backend `/orders/validate-checkout`
- order creation
- payment integration

## CHANGE HISTORY — 2026-09-07

- Clarified global/header pincode vs selected checkout-address pincode.
- Confirmed checkout should recalculate immediately for an automatically selected default address.
- Confirmed checkout summary should be separate from the pre-checkout Cart summary even if the same visual summary component is reused.
- Confirmed unavailable cart items must block checkout without being silently removed.
- Clarified `/cart`, `/checkout`, and `/address` responsibilities.
- Updated Address backend status: `addressType` and `isDefault` are supported by the latest supplied controller.
- Added recommendation to keep checkout state separate from Cart and Address state.

# ITERATION UPDATE — CHECKOUT IMPLEMENTATION + RAZORPAY PAYMENT INTEGRATION
Date: 2026-09-14

This section supersedes older statements in this document that described checkout/payment as only planned. Older sections are retained as historical design notes; this section records the latest CONFIRMED implementation.

## CHECKOUT IMPLEMENTATION — CURRENT CONFIRMED STATE

The checkout flow has now been implemented with separate Cart, Address, Checkout, and Order state.

### Checkout Redux state

A `checkoutSlice.jsx` now exists and tracks:

```text
selectedAddressId
selectedAddress
checkoutSummary
unavailableItems
status
error
validated
```

The checkout state is intentionally separate from Cart and Address state.

### Checkout validation action

`checkoutActions.jsx` contains:

```text
validateCheckout(addressId)
    ↓
POST /cart/validate-checkout
    body: { addressId }
```

The frontend validation effect remains:

```jsx
useEffect(() => {
  if (!selectedAddressId) return;
  dispatch(validateCheckout(selectedAddressId));
}, [selectedAddressId, dispatch]);
```

Therefore selecting an address, including an automatically selected default address, triggers authoritative checkout validation/recalculation.

### Checkout validation backend

The existing checkout calculation is implemented through:

```text
utils/checkoutHelper.js
```

with:

```text
getCheckoutDetails(userId, addressId)
```

The helper:

1. verifies the address belongs to the current user
2. reads `address.pincode`
3. finds the corresponding Pincode record
4. loads the user's active Cart
5. loads active CartItems
6. checks every Product
7. checks Product shelf-life against the selected pincode's shelf-life requirement
8. returns detailed unavailable-item information when needed
9. calculates total weight
10. calculates extra weight charge
11. calculates shipping
12. calculates tax
13. calculates final checkout total

Active calculation:

```text
totalWeight
    = Σ(quantity × CartItem.weight)

extraWeightCharge
    = pincode.extraCostPerKg × totalWeight

shippingCharge
    = pincode.shippingCharge + extraWeightCharge

totalCost
    = Σ(CartItem.totalCost)

taxAmount
    = totalCost × pincode.tax / 100

grandTotal
    = totalCost + taxAmount + shippingCharge
```

There is NO active `>5kg` threshold rule.

### Checkout availability behavior

If an item cannot be delivered to the selected address:

```text
Checkout validation
       ↓
unavailableItems
       ↓
show item + reason
       ↓
block final checkout
```

The item is NOT silently removed from the Cart.

### Continue-to-payment guard

The Checkout page currently prevents continuing unless:

```text
selectedAddressId exists
AND
validated === true
AND
unavailableItems.length === 0
AND
checkout validation is not loading
```

This preserves the rule that payment must not start from an unvalidated checkout state.

## ORDER CREATION — CURRENT CONFIRMED STATE

The Order flow is now implemented.

Backend order routes are mounted under:

```text
/orders
```

Current routes:

```text
POST /orders/checkout
GET  /orders
POST /orders/create-payment-order
POST /orders/verify-payment
```

All current order routes use `validateUser`.

### Frontend order actions

`orderActions.jsx` currently contains:

```text
checkoutOrder(addressId)
createPaymentOrder(orderId)
verifyPayment(payment details)
fetchOrders()
```

### Checkout → Order

`checkoutOrder(addressId)` calls:

```text
POST /orders/checkout
body:
{
  addressId
}
```

The backend creates the internal Order using authoritative checkout data.

The checkout controller was also corrected so that its database transaction is created only after the checkout helper succeeds. Rollback is performed only when a transaction exists and has not already finished.

### Order response used by Checkout

The checkout result supplies:

```text
result.order
result.orderedAddress
result.orderedItems
```

The frontend uses:

```text
result.order.id
```

as the internal order ID for the payment step.

## ORDER MODEL — PAYMENT FIELDS

The existing `Order` model now contains these payment-related fields:

```text
paymentStatus
razorpayOrderId
razorpayPaymentId
```

Current payment defaults:

```text
paymentStatus = "pending"
```

Current meaning:

```text
Order created
    ↓
paymentStatus = pending
```

The existing Order model also contains:

```text
userId
shippingCost
tax
price
grandTotal
status
isActive
```

The model's `beforeSave` hook calculates:

```text
grandTotal = price + tax + shippingCost
```

### Payment migration

A Sequelize migration was successfully run to add:

```text
paymentStatus
razorpayOrderId
razorpayPaymentId
```

Existing Order records receive the default:

```text
paymentStatus = "pending"
```

## MY ORDERS — CURRENT CONFIRMED STATE

`fetchOrders()` calls:

```text
GET /orders
```

The backend `getOrders`:

- uses `req.userId`
- returns only active orders for that user
- includes `OrderedAddress`
- includes `OrderedItem`
- orders by `createdAt DESC`

The My Orders frontend has been tested successfully.

Individual order-details (`getOrderById`) is intentionally deferred.

## RAZORPAY — CURRENT CONFIRMED IMPLEMENTATION

The payment gateway selected for this project is:

```text
Razorpay
```

The project is currently using Razorpay Test Mode.

The backend package:

```text
razorpay
```

has been installed.

### Backend Razorpay utility

File:

```text
Back-End/utils/razorpay.js
```

Current structure:

```js
const Razorpay = require("razorpay");

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

module.exports = razorpay;
```

The backend environment contains:

```text
RAZORPAY_KEY_ID
RAZORPAY_KEY_SECRET
```

IMPORTANT:

```text
RAZORPAY_KEY_ID
    → may be returned to frontend

RAZORPAY_KEY_SECRET
    → backend only
    → never send to frontend
```

Actual secret values are intentionally not documented here.

## CREATE RAZORPAY PAYMENT ORDER

Backend controller:

```text
createPaymentOrder(req, res)
```

Request:

```text
POST /orders/create-payment-order
body:
{
  orderId
}
```

The backend:

1. reads `req.userId`
2. validates that `orderId` exists
3. finds the Order belonging to that user
4. checks the Order is active
5. prevents payment creation for an already-paid order
6. creates a Razorpay order
7. uses the DB Order's `grandTotal`
8. converts rupees to paise
9. saves `razorpayOrderId` on the Order
10. returns the Razorpay order information to the frontend

Amount calculation:

```text
₹1112
   ↓
1112 × 100
   ↓
111200 paise
```

The amount therefore comes from the backend Order, not from a client-supplied amount.

Example confirmed test response:

```json
{
  "message": "Razorpay order created successfully.",
  "razorpayOrderId": "order_Tc13DvVJeDCCj5",
  "amount": 111200,
  "currency": "INR",
  "keyId": "rzp_test_Tc0XOuaO1qN2Ow",
  "orderId": 1
}
```

The exact Razorpay IDs above are historical test values only.

## RAZORPAY SCRIPT LOADING

The Razorpay Checkout SDK is NOT permanently included in `index.html`.

A dynamic loader now exists:

```text
loadRazorpay.jsx
```

The loader:

1. checks `window.Razorpay`
2. returns immediately if already loaded
3. reuses a single in-progress Promise if loading is already happening
4. dynamically adds:

```text
https://checkout.razorpay.com/v1/checkout.js
```

5. resolves `true` on load
6. resolves `false` on load failure
7. resets the stored loading Promise after completion

This avoids loading Razorpay Checkout on every page load.

Confirmed frontend import:

```jsx
import loadRazorpayScript from "../utils/loadRazorpay.jsx";
```

The project was tested in the browser and:

```text
typeof window.Razorpay
```

returned:

```text
"function"
```

The Razorpay popup successfully opened.

The browser showed Razorpay's internal SDK/risk-detection network activity while the SDK loaded. This was investigated and was not determined to be hundreds of duplicate `checkout.js` script tags. Only the expected Razorpay-related script sources were observed.

## RAZORPAY CHECKOUT POPUP

After:

```text
checkoutOrder()
    ↓
createPaymentOrder()
    ↓
loadRazorpayScript()
```

Checkout creates:

```js
const options = {
  key: paymentOrder.keyId,
  amount: paymentOrder.amount,
  currency: paymentOrder.currency,
  name: "Shree Mahalakshmi Sweets",
  description: `Payment for Order #${paymentOrder.orderId}`,
  order_id: paymentOrder.razorpayOrderId,
  ...
};
```

The popup is opened with:

```js
const razorpay = new window.Razorpay(options);
razorpay.open();
```

Prefill currently uses:

```text
result.orderedAddress.fullName
result.orderedAddress.phoneNumber
```

The popup opening has been successfully tested.

At the time of this document update, a complete successful test payment has NOT yet been completed.

## PAYMENT VERIFICATION — CURRENT CONFIRMED STATE

Backend imports:

```js
const crypto = require("crypto");
const razorpay = require("../utils/razorpay");
```

Backend route:

```text
POST /orders/verify-payment
```

Frontend action:

```text
verifyPayment(...)
```

Frontend sends:

```text
orderId
razorpay_order_id
razorpay_payment_id
razorpay_signature
```

Backend verification flow:

```text
Frontend Razorpay callback
        ↓
send payment details to backend
        ↓
find Order by:
    orderId
    userId
    isActive
        ↓
reject if already paid
        ↓
verify DB razorpayOrderId
        matches
Razorpay razorpay_order_id
        ↓
generate HMAC SHA256 signature
using RAZORPAY_KEY_SECRET
        ↓
compare generated signature
with Razorpay signature
        ↓
if valid:
    paymentStatus = "paid"
    razorpayPaymentId = supplied payment ID
    status = "confirmed"
        ↓
save Order
```

The backend response is:

```text
Payment verified successfully.
```

with the updated Order.

### Frontend verification state

`orderSlice.jsx` now tracks:

```text
paymentVerificationStatus
paymentVerificationError
```

States:

```text
idle
loading
succeeded
failed
```

On successful verification, Redux updates:

```text
state.order
```

with the returned verified Order.

## CURRENT PAYMENT CALLBACK FLOW

The current Razorpay `handler` sends the gateway response to the backend:

```text
Razorpay popup
      ↓
successful gateway callback
      ↓
verifyPayment({
  orderId,
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature
})
      ↓
POST /orders/verify-payment
      ↓
backend HMAC verification
      ↓
Order marked paid/confirmed
```

The frontend does NOT treat merely opening the Razorpay popup as payment success.

## CURRENT PAYMENT STATE

Confirmed:

```text
Before payment:
paymentStatus = "pending"

After successful backend verification:
paymentStatus = "paid"
status = "confirmed"
```

The project deliberately keeps payment verification on the backend.

## IMPORTANT CURRENT GAPS BEFORE FINAL PAYMENT FLOW IS COMPLETE

The following are NOT yet implemented/verified and should be handled next:

### 1. Complete Test-Mode Payment

The Razorpay popup has opened successfully, but a complete test payment has not yet been completed.

First test:

```text
Checkout
 → Razorpay popup
 → complete Test Mode payment
 → handler
 → verifyPayment
 → backend
 → DB Order becomes paid/confirmed
```

### 2. Clear Cart Only After Verified Payment

Current architecture requires:

```text
Payment verified successfully
        ↓
clear active CartItems
```

The cart must NOT be cleared merely because:

- Checkout was clicked
- Razorpay popup opened
- frontend callback fired

The final cart-clearing operation should be server-side and tied to successful payment verification.

### 3. Strengthen Backend Payment Verification

The current implementation verifies the Razorpay signature and Razorpay order ID.

Before considering the payment flow production-ready, the backend should additionally verify the payment's authoritative gateway state/amount as appropriate and make the verification idempotent.

### 4. Duplicate Payment Order Handling

Current `createPaymentOrder` creates a Razorpay order when called.

A future hardening step should handle:

```text
rapid duplicate clicks
existing pending Razorpay order
retrying payment for an existing unpaid Order
```

without creating unnecessary duplicate gateway orders.

### 5. Payment Failure / Cancellation UX

The current successful verification path is implemented.

Explicit frontend handling for:

```text
payment failed
payment cancelled
popup dismissed
retry payment
```

still needs to be finalized.

## CURRENT END-TO-END PAYMENT ARCHITECTURE

```text
                     CART
                       │
                       ▼
                  CHECKOUT
                       │
                       ▼
              Select Address
                       │
                       ▼
          validateCheckout(addressId)
                       │
                       ▼
            Backend recalculates
             authoritative totals
                       │
             ┌─────────┴─────────┐
             │                   │
           invalid             valid
             │                   │
             ▼                   ▼
       show issues          checkoutOrder()
             │                   │
             │                   ▼
             │             Create DB Order
             │             payment = pending
             │                   │
             │                   ▼
             │          createPaymentOrder()
             │                   │
             │                   ▼
             │             Razorpay Order
             │                   │
             │                   ▼
             │            Razorpay Popup
             │                   │
             │                   ▼
             │            User completes
             │                payment
             │                   │
             │                   ▼
             │            Razorpay callback
             │                   │
             │                   ▼
             │            verifyPayment()
             │                   │
             │                   ▼
             │       Backend verifies signature
             │                   │
             │                   ▼
             │       paymentStatus = paid
             │       status = confirmed
             │                   │
             │                   ▼
             │          CLEAR CART (NEXT)
             │                   │
             │                   ▼
             │          Order confirmation
```

## CURRENT FILES REPRESENTED BY THIS PAYMENT ITERATION

The project context now additionally represents:

```text
Frontend
- checkoutActions.jsx
- checkoutSlice.jsx
- Checkout.jsx payment flow
- orderActions.jsx
- orderSlice.jsx
- loadRazorpay.jsx

Backend
- checkoutHelper.js
- orderController.js
- orderRoutes.js
- razorpay.js

Database
- Order payment fields
- payment migration
```

## CURRENT ROUTE MAP — ORDER DOMAIN

```text
POST /orders/checkout
    → validateUser
    → checkout

GET /orders
    → validateUser
    → getOrders

POST /orders/create-payment-order
    → validateUser
    → createPaymentOrder

POST /orders/verify-payment
    → validateUser
    → verifyPayment
```

## CURRENT REDUX ORDER STATE

```text
order
├── order
├── orders
├── orderedAddress
├── orderedItems
├── status
├── error
│
├── paymentOrder
├── paymentStatus
├── paymentError
│
├── paymentVerificationStatus
└── paymentVerificationError
```

## IMPORTANT ARCHITECTURAL RULES — NOW CONFIRMED IN IMPLEMENTATION

The following rules are now not merely design recommendations; they are reflected in the current implementation:

```text
1. Cart remains the shopping-basket state.

2. Checkout has separate state.

3. Selected checkout address is authoritative for checkout pincode calculation.

4. Selecting a checkout address does NOT overwrite global
   sessionStorage.pincode.

5. Backend recalculates price, tax, shipping and grand total.

6. Order is created before payment completes.

7. Payment initially remains pending.

8. Razorpay receives the backend-calculated Order grandTotal.

9. Razorpay Key Secret remains backend-only.

10. Frontend Razorpay success is NOT the final authority.

11. Backend verifies the payment response before marking paid.

12. Unavailable items are not silently removed from Cart.

13. Cart should only be cleared after successful backend payment verification.
```

## CHANGE HISTORY

- 2026-09-14: Checkout validation implemented through `validateCheckout(addressId)` and `/cart/validate-checkout`.
- 2026-09-14: Added confirmed Checkout Redux state for selected address, summary, unavailable items, validation status and validity.
- 2026-09-14: Confirmed `checkoutHelper.js` performs authoritative address, pincode, cart, shelf-life and checkout-total validation.
- 2026-09-14: Confirmed Order creation is connected to the checkout flow.
- 2026-09-14: Added Order payment fields `paymentStatus`, `razorpayOrderId`, and `razorpayPaymentId` plus successful migration.
- 2026-09-14: Added `createPaymentOrder` backend/frontend flow using Razorpay Test Mode.
- 2026-09-14: Added dynamic Razorpay Checkout SDK loader in `loadRazorpay.jsx`.
- 2026-09-14: Successfully opened the Razorpay Checkout popup from the frontend.
- 2026-09-14: Added server-side Razorpay HMAC signature verification through `/orders/verify-payment`.
- 2026-09-14: Added frontend `verifyPayment` thunk and Redux verification state.
- 2026-09-14: Connected the Razorpay callback to backend payment verification.
- 2026-09-14: Confirmed My Orders frontend works through `GET /orders`.
- 2026-09-14: Payment test has not yet been completed end-to-end; cart clearing, failure/cancellation UX, duplicate-payment-order handling, and stronger gateway-state/amount verification remain next steps.
