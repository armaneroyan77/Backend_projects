# ShopAPI

A REST API for a small online shop, built with Node.js and Express 5. It covers the full path from sign-up to delivery: products, categories, reviews, cart, orders and payments.

All data is kept in memory. It is reset to the seed data (3 categories, 10 products and one admin) every time the server restarts.

## Features

- Bearer token authentication with two roles: `customer` and `admin`
- Product filtering, search, sorting and pagination
- Stock checks when adding to the cart and at checkout
- `Idempotency-Key` support, so a repeated request does not create a second order or payment
- Payment results delivered by a webhook signed with HMAC-SHA256
- Errors in the Problem Details format (RFC 9457)
- Rate limiting per IP address

## Getting started

Requires Node.js 18 or newer (developed on Node.js 26).

```bash
git clone https://github.com/armaneroyan77/Backend_projects.git
cd Backend_projects/shop
npm install
npm start
```

The API runs at `http://localhost:3000/api/v1`.

| Command       | Description                              |
| ------------- | ---------------------------------------- |
| `npm start`   | Start the server                         |
| `npm run dev` | Start the server and restart on changes  |
| `npm test`    | Run the tests                            |

## Configuration

Settings are read from environment variables:

| Variable                | Default              | Description                           |
| ----------------------- | -------------------- | ------------------------------------- |
| `PORT`                  | `3000`               | Server port                           |
| `ADMIN_EMAIL`           | `admin@shop.example` | Email of the seeded admin             |
| `ADMIN_PASSWORD`        | `admin12345`         | Password of the seeded admin          |
| `WEBHOOK_SECRET`        | `dev-webhook-secret` | Secret used to sign payment webhooks  |
| `RATE_LIMIT_PER_MINUTE` | `300`                | Requests allowed per IP per minute    |

The defaults are for local development only. Set your own `ADMIN_PASSWORD` and `WEBHOOK_SECRET` anywhere else.

`.env` files are not loaded automatically. Pass variables in the shell:

```bash
PORT=4000 ADMIN_PASSWORD=my-password npm start
```

## Quick example

```bash
# Sign up
curl -X POST http://localhost:3000/api/v1/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Ani","email":"ani@example.com","password":"secret123"}'

# Log in and copy the token from the response
curl -X POST http://localhost:3000/api/v1/tokens \
  -H "Content-Type: application/json" \
  -d '{"email":"ani@example.com","password":"secret123"}'

# Add a product to the cart
curl -X POST http://localhost:3000/api/v1/me/cart/items \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"productId":1,"quantity":2}'
```

Tokens expire after 24 hours.

## Endpoints

All paths start with `/api/v1`.

### Users and authentication

| Method | Path      | Access    | Description               |
| ------ | --------- | --------- | ------------------------- |
| POST   | `/users`  | Public    | Sign up as a customer     |
| POST   | `/tokens` | Public    | Log in and get a token    |
| GET    | `/me`     | Logged in | Get your profile          |
| PATCH  | `/me`     | Logged in | Update your name or email |

### Addresses

| Method | Path                | Access   | Description         |
| ------ | ------------------- | -------- | ------------------- |
| GET    | `/me/addresses`     | Customer | List your addresses |
| POST   | `/me/addresses`     | Customer | Add an address      |
| GET    | `/me/addresses/:id` | Customer | Get an address      |
| PATCH  | `/me/addresses/:id` | Customer | Update an address   |
| DELETE | `/me/addresses/:id` | Customer | Delete an address   |

### Categories

| Method | Path              | Access | Description                               |
| ------ | ----------------- | ------ | ----------------------------------------- |
| GET    | `/categories`     | Public | List categories                           |
| GET    | `/categories/:id` | Public | Get a category                            |
| POST   | `/categories`     | Admin  | Create a category                         |
| PATCH  | `/categories/:id` | Admin  | Rename a category                         |
| DELETE | `/categories/:id` | Admin  | Delete a category that has no products    |

### Products

| Method | Path            | Access | Description                 |
| ------ | --------------- | ------ | --------------------------- |
| GET    | `/products`     | Public | List and search products    |
| GET    | `/products/:id` | Public | Get a product               |
| POST   | `/products`     | Admin  | Create a product            |
| PATCH  | `/products/:id` | Admin  | Update a product            |
| DELETE | `/products/:id` | Admin  | Delete a product            |

Query parameters for `GET /products`:

| Parameter              | Description                                             |
| ---------------------- | ------------------------------------------------------- |
| `categoryId`           | Only products in this category                          |
| `minPrice`, `maxPrice` | Price range                                             |
| `inStock`              | `true` returns only products in stock                   |
| `q`                    | Search by name                                          |
| `sort`                 | `name` (default), `-name`, `price` or `-price`          |

Example: `/products?categoryId=1&maxPrice=20000&inStock=true&sort=price`

### Reviews

| Method | Path                    | Access          | Description                               |
| ------ | ----------------------- | --------------- | ----------------------------------------- |
| GET    | `/products/:id/reviews` | Public          | List reviews of a product                 |
| POST   | `/products/:id/reviews` | Customer        | Add a review (one per product, rating 1–5) |
| GET    | `/reviews/:id`          | Public          | Get a review                              |
| DELETE | `/reviews/:id`          | Author or admin | Delete a review                           |

### Cart

| Method | Path                        | Access   | Description                |
| ------ | --------------------------- | -------- | -------------------------- |
| GET    | `/me/cart`                  | Customer | Get the cart and its total |
| POST   | `/me/cart/items`            | Customer | Add a product              |
| PATCH  | `/me/cart/items/:productId` | Customer | Change the quantity        |
| DELETE | `/me/cart/items/:productId` | Customer | Remove a product           |
| DELETE | `/me/cart/items`            | Customer | Empty the cart             |

### Orders

| Method | Path                  | Access         | Description                                     |
| ------ | --------------------- | -------------- | ----------------------------------------------- |
| POST   | `/orders`             | Customer       | Create an order from the cart \*                |
| GET    | `/me/orders`          | Customer       | List your orders (filter: `status`)             |
| GET    | `/orders/:id`         | Owner or admin | Get an order                                    |
| POST   | `/orders/:id/cancel`  | Owner          | Cancel a pending or paid order                  |
| GET    | `/orders`             | Admin          | List all orders (filters: `status`, `customerId`) |
| POST   | `/orders/:id/ship`    | Admin          | Mark a paid order as shipped                    |
| POST   | `/orders/:id/deliver` | Admin          | Mark a shipped order as delivered               |

### Payments

| Method | Path                   | Access           | Description                     |
| ------ | ---------------------- | ---------------- | ------------------------------- |
| POST   | `/orders/:id/payments` | Owner            | Start a payment \*              |
| GET    | `/payments/:id`        | Owner            | Get a payment                   |
| POST   | `/webhooks/payments`   | Signed request   | Receive the result of a payment |

\* Requires an `Idempotency-Key` header.

## How it works

### Order statuses

```text
pending -> paid -> shipped -> delivered
   |        |
   +--------+--> cancelled
```

Creating an order takes the products out of stock and empties the cart. Cancelling puts them back in stock, and a paid order is also refunded.

### Payments

A new payment is `pending`. The payment provider then reports the result to `/webhooks/payments`:

```json
{ "eventId": "evt_1", "paymentId": 1, "status": "succeeded" }
```

`status` is `succeeded` or `failed`. After a failed payment the order stays `pending`, so the customer can try again. Repeated events with the same `eventId` are ignored.

The `X-Signature` header must contain the HMAC-SHA256 of the raw request body in hex, made with `WEBHOOK_SECRET`. To simulate the provider locally:

```bash
BODY='{"eventId":"evt_1","paymentId":1,"status":"succeeded"}'
SIGNATURE=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac 'dev-webhook-secret' | awk '{print $NF}')

curl -i -X POST http://localhost:3000/api/v1/webhooks/payments \
  -H "Content-Type: application/json" \
  -H "X-Signature: $SIGNATURE" \
  -d "$BODY"
```

### Prices

Prices are whole numbers in Armenian drams (`AMD`). An order keeps the product names and prices from the moment it was created.

### Pagination

Lists accept `page` (default 1) and `limit` (default 20, maximum 100):

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 }
}
```

### Errors

```json
{
  "type": "about:blank",
  "title": "Validation Failed",
  "status": 422,
  "detail": "The request has invalid fields",
  "instance": "/api/v1/users",
  "errors": [{ "field": "email", "message": "is required" }]
}
```

The `errors` list is included only when specific fields are invalid.

## Project structure

```text
src/
  server.js      Starts the server
  app.js         Creates the Express app and connects the routes
  config.js      Settings
  db.js          In-memory data and seed data
  errors.js      Error classes and the error handler
  serializers.js Chooses which fields the client can see
  middleware/    Authentication, idempotency and rate limiting
  routes/        API endpoints
  utils/         Passwords, query parameters and validation
tests/
  api.test.js    API tests
```
