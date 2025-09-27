/**
 * @swagger
 * /api/start:
 *   post:
 *     summary: Create a new wallet account
 *     description: Creates a new Starknet wallet account for a user with phone number and PIN
 *     tags: [Wallet]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone_number
 *               - pin
 *             properties:
 *               phone_number:
 *                 type: string
 *                 description: User's phone number
 *                 example: "1234567890"
 *               pin:
 *                 type: string
 *                 description: 6-digit PIN for wallet security
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Wallet created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               message: "Account created successfully, your wallet address is 0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef. Fund this wallet address and request to deploy your account"
 *               status: true
 *       400:
 *         description: User already exists or validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "User already exists, you can proceed to carry out transactions"
 *               status: false
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/deploy_account:
 *   post:
 *     summary: Deploy wallet account to blockchain
 *     description: Deploys the user's wallet account to the Starknet blockchain. Account must be funded first.
 *     tags: [Wallet]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone_number
 *               - pin
 *             properties:
 *               phone_number:
 *                 type: string
 *                 description: User's phone number
 *                 example: "1234567890"
 *               pin:
 *                 type: string
 *                 description: 6-digit PIN for wallet security
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Account deployed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               message: "Account deployed successfully, txn hash is https://sepolia.voyager.online/tx/0x1234567890abcdef"
 *               status: true
 *       400:
 *         description: Account already deployed, user not found, or insufficient balance
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Account not yet funded. Please fund your wallet address before deploying."
 *               status: false
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/get_wallet_address:
 *   post:
 *     summary: Get user's wallet address
 *     description: Retrieves the wallet address for a registered user
 *     tags: [Wallet]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone_number
 *             properties:
 *               phone_number:
 *                 type: string
 *                 description: User's phone number
 *                 example: "1234567890"
 *     responses:
 *       200:
 *         description: Wallet address retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               message: "Your wallet address is 0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef"
 *               status: true
 *       400:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/get_balance:
 *   post:
 *     summary: Get wallet balance
 *     description: Retrieves the current STRK balance for a user's wallet
 *     tags: [Wallet]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone_number
 *             properties:
 *               phone_number:
 *                 type: string
 *                 description: User's phone number
 *                 example: "1234567890"
 *     responses:
 *       200:
 *         description: Balance retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               message: "Your balance is 100.5 STRK"
 *               status: true
 *       400:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/transfer:
 *   post:
 *     summary: Transfer STRK tokens
 *     description: Transfer STRK tokens from sender to receiver. Account must be deployed first.
 *     tags: [Transactions]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone_number
 *               - amount
 *               - pin
 *             properties:
 *               phone_number:
 *                 type: string
 *                 description: Sender's phone number
 *                 example: "1234567890"
 *               amount:
 *                 type: number
 *                 description: Amount to transfer in STRK
 *                 example: 10.5
 *               pin:
 *                 type: string
 *                 description: 6-digit PIN for wallet security
 *                 example: "123456"
 *               receiver_address:
 *                 type: string
 *                 description: Receiver's wallet address (optional if receiver_phone_number provided)
 *                 example: "0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890"
 *               receiver_phone_number:
 *                 type: string
 *                 description: Receiver's phone number (optional if receiver_address provided)
 *                 example: "0987654321"
 *     responses:
 *       200:
 *         description: Transfer successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               message: "Transfer successful, txn hash is https://sepolia.voyager.online/tx/0x1234567890abcdef"
 *               status: true
 *               data:
 *                 transaction_id: "uuid-here"
 *                 transaction_hash: "0x1234567890abcdef"
 *       400:
 *         description: Transfer failed, validation error, or account not deployed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Account not yet deployed. Please deploy your account first."
 *               status: false
 *               data:
 *                 transaction_id: "uuid-here"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/get_transactions:
 *   post:
 *     summary: Get transaction history
 *     description: Retrieves transaction history for a user (as sender or receiver)
 *     tags: [Transactions]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone_number
 *             properties:
 *               phone_number:
 *                 type: string
 *                 description: User's phone number
 *                 example: "1234567890"
 *               limit:
 *                 type: integer
 *                 description: "Number of transactions to return (default: 10)"
 *                 example: 10
 *               offset:
 *                 type: integer
 *                 description: "Number of transactions to skip (default: 0)"
 *                 example: 0
 *     responses:
 *       200:
 *         description: Transaction history retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               message: "Transaction history retrieved successfully"
 *               status: true
 *               data:
 *                 transactions:
 *                   - id: "uuid-here"
 *                     sender_phone_number: "1234567890"
 *                     receiver_phone_number: "0987654321"
 *                     amount: 10.5
 *                     status: "completed"
 *                     transaction_hash: "0x1234567890abcdef"
 *                     created_at: "2024-01-01T12:00:00Z"
 *                 count: 1
 *       400:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check
 *     description: Check if the API server is running
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Server is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "healthy"
 *                 uptime:
 *                   type: number
 *                   description: Server uptime in seconds
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                   description: Current server timestamp
 */
