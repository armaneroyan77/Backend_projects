import { db } from './db.js';

// These functions choose which fields the client can see.
// For example, passwordHash must never be sent.

export function userView(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function addressView(address) {
  return {
    id: address.id,
    line1: address.line1,
    city: address.city,
    country: address.country,
    postalCode: address.postalCode,
    createdAt: address.createdAt,
    updatedAt: address.updatedAt,
  };
}

export function categoryView(category) {
  return {
    id: category.id,
    name: category.name,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

export function productView(product) {
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    currency: product.currency,
    stock: product.stock,
    categoryId: product.categoryId,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function reviewView(review) {
  const author = db.users.find((user) => user.id === review.userId);

  return {
    id: review.id,
    productId: review.productId,
    userId: review.userId,
    authorName: author ? author.name : null,
    rating: review.rating,
    text: review.text,
    createdAt: review.createdAt,
  };
}

export function orderView(order) {
  const items = order.items.map((item) => {
    return {
      productId: item.productId,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      subtotal: item.price * item.quantity,
    };
  });

  return {
    id: order.id,
    userId: order.userId,
    status: order.status,
    items: items,
    total: order.total,
    currency: order.currency,
    shippingAddress: order.shippingAddress,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export function paymentView(payment) {
  return {
    id: payment.id,
    orderId: payment.orderId,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
  };
}
