# Flow Backend API

A TypeScript-based Express.js backend application for Flow - a comprehensive personal productivity management system.

## Project Overview

Flow Backend is designed to handle:
- **Authentication**: User registration and login with JWT tokens
- **Expense Management**: Track and manage personal expenses
- **Dashboard**: Centralized dashboard with statistics and summaries
- **Fitness Tracking**: Monitor fitness activities and progress
- **Assignments**: Create and manage personal or work assignments

## Project Structure

```
FlowBackend/
├── src/
│   ├── app.ts                 # Express application setup
│   ├── server.ts              # Server entry point
│   ├── config/
│   │   ├── database.ts        # MongoDB connection configuration
│   │   └── env.ts             # Environment variables
│   ├── middleware/
│   │   ├── errorHandler.ts    # Global error handling middleware
│   │   └── authMiddleware.ts  # JWT authentication middleware
│   ├── moduels/               # Application modules (note: typo "moduels" is intentional)
│   │   ├── auth/              # Authentication module
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── auth.model.ts
│   │   │   ├── auth.route.ts
│   │   │   ├── auth.types.ts
│   │   │   └── auth.validation.ts
│   │   ├── expense/           # Expense management module
│   │   ├── dashboard/         # Dashboard module
│   │   ├── fitness/           # Fitness tracking module
│   │   └── assignment/        # Assignment management module
│   ├── types/
│   │   └── common.types.ts    # Common TypeScript types
│   └── utils/
│       └── helpers.ts         # Utility helper functions
├── docs/                      # Documentation
├── dist/                      # Compiled JavaScript output
├── package.json
├── tsconfig.json
├── .env                       # Environment variables
└── README.md

```

## Setup Instructions

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or cloud)
- npm or yarn package manager

### Installation

1. **Clone the repository**
   ```bash
   cd FlowBackend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   
   Create a `.env` file in the root directory with the following variables:
   ```env
   PORT=4000
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRES_IN=1d
   MONGODB_URI=mongodb://localhost:27017/flowdb
   NODE_ENV=development
   ```

4. **Start MongoDB**
   
   Make sure MongoDB is running on your machine:
   ```bash
   # On Windows with MongoDB installed
   mongod
   
   # Or use MongoDB Atlas cloud
   ```

5. **Run the application**
   
   **Development mode** (with hot reload):
   ```bash
   npm run dev
   ```
   
   **Build**:
   ```bash
   npm run build
   ```
   
   **Production**:
   ```bash
   npm run start
   ```

## API Endpoints

### Health Check
- `GET /test` - Test endpoint
- `GET /health` - Health check endpoint

### Authentication
- `POST /api/v1/auth/register` - Register a new user
- `POST /api/v1/auth/login` - Login user

### Expenses (Protected)
- `POST /api/v1/expenses` - Create expense
- `GET /api/v1/expenses` - Get all expenses
- `GET /api/v1/expenses/:id` - Get single expense
- `PUT /api/v1/expenses/:id` - Update expense
- `DELETE /api/v1/expenses/:id` - Delete expense

### Dashboard (Protected)
- `GET /api/v1/dashboard/summary` - Get dashboard summary
- `GET /api/v1/dashboard/stats` - Get statistics
- `GET /api/v1/dashboard/charts` - Get chart data

### Fitness (Protected)
- `POST /api/v1/fitness` - Create fitness activity
- `GET /api/v1/fitness` - Get all activities
- `GET /api/v1/fitness/:id` - Get single activity
- `PUT /api/v1/fitness/:id` - Update activity
- `DELETE /api/v1/fitness/:id` - Delete activity
- `GET /api/v1/fitness/stats/summary` - Get fitness statistics

### Assignments (Protected)
- `POST /api/v1/assignments` - Create assignment
- `GET /api/v1/assignments` - Get all assignments
- `GET /api/v1/assignments/:id` - Get single assignment
- `PUT /api/v1/assignments/:id` - Update assignment
- `DELETE /api/v1/assignments/:id` - Delete assignment
- `GET /api/v1/assignments/:id/progress` - Get assignment progress

## Authentication

Protected routes require a JWT token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

The JWT token is received after successful login or registration.

## Technologies Used

- **Express.js** - Web framework
- **TypeScript** - Type-safe JavaScript
- **Mongoose** - MongoDB ODM
- **JWT** - Token-based authentication
- **bcrypt** - Password hashing
- **Cors** - Cross-Origin Resource Sharing
- **dotenv** - Environment variables

## Development Tools

- **nodemon** - Auto-restart server on file changes
- **tsx** - TypeScript execution
- **ts-node** - TypeScript Node.js execution

## Error Handling

The application includes a global error handler middleware that:
- Catches and logs all errors
- Returns standardized error responses
- Provides stack traces in development mode

## Response Format

### Success Response
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... },
  "token": "jwt_token_here" (optional)
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error description"
}
```

## Contributing

Guidelines for contributing to this project:

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## License

ISC

## Author

Flow Team

## Next Steps

The following modules need implementation:
- [ ] Complete Expense model, service, and controller
- [ ] Complete Dashboard model, service, and controller
- [ ] Complete Fitness model, service, and controller
- [ ] Complete Assignment model, service, and controller
- [ ] Add input validation middleware
- [ ] Add rate limiting
- [ ] Add logging system
- [ ] Add tests (unit and integration)
- [ ] Add API documentation with Swagger/OpenAPI
