# RESTful Authentication API Reference

This document describes the endpoints, authorization schemes, request structures, and response formats for the Authentication API.

## Base URL
- **Local Development**: `http://localhost:3000`
- **Prefix**: `/api` (all routes except the root page)

## Authentication Headers
Protected endpoints require a Bearer token in the `Authorization` header:
```http
Authorization: Bearer <your_access_token>
```

---

## Authentication Endpoints Summary

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| **POST** | `/auth/register` | Register a new user account | No |
| **GET/POST** | `/auth/verify-email` | Verify email address using link token | No |
| **POST** | `/auth/login` | Authenticate credentials and get tokens | No |
| **POST** | `/auth/refresh` | Refresh an expired access token | No |
| **POST** | `/auth/logout` | Log out and invalidate sessions | No |
| **POST** | `/auth/forgot-password` | Trigger password reset email flow | No |
| **POST** | `/auth/reset-password` | Reset password using link token | No |

---

## Profile Endpoints Summary

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| **GET** | `/users/me` | Fetch active user profile details | Yes |
| **PATCH** | `/users/me` | Update name or avatar URL | Yes |
| **DELETE** | `/users/me` | Soft delete/deactivate user account | Yes |

---

## Endpoint Details

### 1. User Registration
Creates a new inactive account and sends a verification link to their email address.

- **URL**: `/api/auth/register`
- **Method**: `POST`
- **Request Body (JSON)**:
  ```json
  {
    "email": "user@example.com",
    "password": "Password123!",
    "name": "Jane Doe",
    "avatar": "https://example.com/avatar.png"
  }
  ```
- **Password Strength Rules**:
  - Minimum 8 characters, maximum 30 characters.
  - At least one uppercase letter, one lowercase letter, one number, and one special character (`@$!%*?&`).
- **Success Response (201 Created)**:
  ```json
  {
    "success": true,
    "message": "User registered successfully. Please check your email to verify your account.",
    "data": {
      "user": {
        "id": "a7b8c9d0-1234-5678-abcd-ef0123456789",
        "email": "user@example.com",
        "name": "Jane Doe",
        "avatar": "https://example.com/avatar.png",
        "is_verified": false,
        "created_at": "2026-05-23T22:00:00.000Z",
        "updated_at": "2026-05-23T22:00:00.000Z"
      }
    }
  }
  ```
- **Error Response (400 Bad Request - Email Registered)**:
  ```json
  {
    "success": false,
    "message": "Email is already registered."
  }
  ```

---

### 2. Verify Email
Verifies a registered account using the link token from the email.

- **URL**: `/api/auth/verify-email`
- **Method**: `GET` or `POST`
- **Parameters**: `token` (can be passed in query string or request body)
  - *Query Parameter example*: `/api/auth/verify-email?token=eyJhbGciOi...`
  - *Body Parameter example*: `{"token": "eyJhbGciOi..."}`
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Email verified successfully.",
    "data": {
      "user": {
        "id": "a7b8c9d0-1234-5678-abcd-ef0123456789",
        "email": "user@example.com",
        "name": "Jane Doe",
        "avatar": "https://example.com/avatar.png",
        "is_verified": true,
        "created_at": "2026-05-23T22:00:00.000Z",
        "updated_at": "2026-05-23T22:05:00.000Z"
      }
    }
  }
  ```
- **Error Response (400 Bad Request - Expired/Invalid)**:
  ```json
  {
    "success": false,
    "message": "Invalid or expired email verification link."
  }
  ```

---

### 3. User Login
Authenticates user credentials. Returns a short-lived access token in the JSON body, and sets a 7-day refresh token in a secure, `httpOnly` cookie.

- **URL**: `/api/auth/login`
- **Method**: `POST`
- **Rate Limit**: 5 attempts per 15 minutes per IP.
- **Request Body (JSON)**:
  ```json
  {
    "email": "user@example.com",
    "password": "Password123!"
  }
  ```
- **Success Response (200 OK)**:
  - *Headers*: `Set-Cookie: refreshToken=eyJhbGci...; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800`
  - *Body*:
    ```json
    {
      "success": true,
      "message": "Logged in successfully.",
      "data": {
        "user": {
          "id": "a7b8c9d0-1234-5678-abcd-ef0123456789",
          "email": "user@example.com",
          "name": "Jane Doe",
          "avatar": "https://example.com/avatar.png",
          "is_verified": true,
          "created_at": "2026-05-23T22:00:00.000Z"
        },
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
      }
    }
    ```
- **Error Response (401 Unauthorized)**:
  ```json
  {
    "success": false,
    "message": "Invalid email or password."
  }
  ```

---

### 4. Refresh Access Token
Issues a new Access Token using the HttpOnly Refresh Token cookie.

- **URL**: `/api/auth/refresh`
- **Method**: `POST`
- **Cookies**: Requires `refreshToken` cookie.
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Access token refreshed successfully.",
    "data": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
  }
  ```
- **Error Response (401 Unauthorized)**:
  ```json
  {
    "success": false,
    "message": "Session has expired or token is revoked."
  }
  ```

---

### 5. User Logout
Invalidates the current session's refresh token in Redis and deletes the HTTP-only cookie.

- **URL**: `/api/auth/logout`
- **Method**: `POST`
- **Success Response (200 OK)**:
  - *Headers*: `Set-Cookie: refreshToken=; Max-Age=0`
  ```json
  {
    "success": true,
    "message": "Logged out successfully."
  }
  ```

---

### 6. Forgot Password
Triggers a password reset email flow. For security against email-enumeration attacks, this route always returns a generic success response.

- **URL**: `/api/auth/forgot-password`
- **Method**: `POST`
- **Request Body (JSON)**:
  ```json
  {
    "email": "user@example.com"
  }
  ```
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "If that email exists in our system, we have sent a password reset link."
  }
  ```

---

### 7. Reset Password
Validates the reset token and updates the user's password. It also invalidates all active sessions for the user.

- **URL**: `/api/auth/reset-password`
- **Method**: `POST`
- **Parameters**: `token` (can be passed in query string or body)
- **Request Body (JSON)**:
  ```json
  {
    "password": "NewPassword123!"
  }
  ```
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Password has been reset successfully. You can now login with your new password."
  }
  ```

---

### 8. Get User Profile
Retrieves the profile information of the authenticated user.

- **URL**: `/api/users/me`
- **Method**: `GET`
- **Headers**: `Authorization: Bearer <accessToken>`
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "User profile retrieved successfully.",
    "data": {
      "user": {
        "id": "a7b8c9d0-1234-5678-abcd-ef0123456789",
        "email": "user@example.com",
        "name": "Jane Doe",
        "avatar": "https://example.com/avatar.png",
        "is_verified": true,
        "created_at": "2026-05-23T22:00:00.000Z",
        "updated_at": "2026-05-23T22:05:00.000Z"
      }
    }
  }
  ```

---

### 9. Update Profile
Updates the name or avatar URL of the authenticated user.

- **URL**: `/api/users/me`
- **Method**: `PATCH`
- **Headers**: `Authorization: Bearer <accessToken>`
- **Request Body (JSON)**:
  ```json
  {
    "name": "Jane Smith",
    "avatar": "https://example.com/new-avatar.png"
  }
  ```
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Profile updated successfully.",
    "data": {
      "user": {
        "id": "a7b8c9d0-1234-5678-abcd-ef0123456789",
        "email": "user@example.com",
        "name": "Jane Smith",
        "avatar": "https://example.com/new-avatar.png",
        "is_verified": true,
        "created_at": "2026-05-23T22:00:00.000Z",
        "updated_at": "2026-05-23T22:10:00.000Z"
      }
    }
  }
  ```

---

### 10. Soft Delete Account
Marks the user's account as deactivated and revokes all active refresh tokens in Redis.

- **URL**: `/api/users/me`
- **Method**: `DELETE`
- **Headers**: `Authorization: Bearer <accessToken>`
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Account has been deactivated successfully."
  }
  ```
