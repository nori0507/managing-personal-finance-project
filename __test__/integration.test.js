/** @jest-environment node */
process.env.NODE_ENV = "test";
// unique identifier
const { randomUUID } = require("crypto");

// using supoertest for the integration testing
const request = require("supertest");
const { app, sequelize, User } = require("../api-service");

// allow extra time for the cloud database connection
jest.setTimeout(30000);

// prepare the database before running tests
beforeAll(async () => {
    await sequelize.authenticate();
    await sequelize.sync();
});

// close the database connection after all tests
afterAll(async () => {
    await sequelize.close();
});

// verify that the testing database is connected (30 sec)
describe("Database Integration", () => {
    test("Successfully connection to the testing database", async () => {
        await expect(sequelize.authenticate()).resolves.not.toThrow();
    });
});

// tests for the authorixation integration
describe("Authentication integration", () => {

    const email = `integration-${randomUUID()}@example.com`;
    const password = "TestPass123!";

    // maintain the login session, automatically stores and reuses cookies across multiple HTTP requests
    const agent = request.agent(app);

    test("user can sign up, log in, retrieve and update personal information", async () => {

        // create an account
        const signupResponse = await agent.post("/signup").send({email, password});

        expect(signupResponse.status).toBe(201);
        expect(signupResponse.body.success).toBe(true);

        // login with the created account
        const loginResponse = await agent.post("/login").send({email, password});

        expect(loginResponse.status).toBe(200);
        expect(loginResponse.body.success).toBe(true);

        // retrieve personal information
        const personalInfoResponse = await agent.get("/personal-info");

        expect(personalInfoResponse.status).toBe(200);
        expect(personalInfoResponse.body.success).toBe(true);
        expect(personalInfoResponse.body.personalInfo.email).toBe(email);

        // update personal information
        // info of the new personal info
        const updatedInfo = {
            fName: "Test",
            lName: "User",
            email: "personal@test.com",
            phone: "1234567890",
            address: "123 East Street",
            country: "Japan"
        };

        const updateResponse = await agent.put("/personal-info").send(updatedInfo);

        expect(updateResponse.status).toBe(200);
        expect(updateResponse.body.success).toBe(true);

        // retrieve the updated personal information
        const updatedInfoResponse = await agent.get("/personal-info");

        expect(updatedInfoResponse.status).toBe(200);
        expect(updatedInfoResponse.body.success).toBe(true);
        expect(updatedInfoResponse.body.personalInfo).toMatchObject(updatedInfo);
    });

    // delete the account created by this test, so that the following tests will not be conducted on this account
    afterAll(async () => {
        await User.destroy({where: { email }});
    });
});

// tests for dinancial management integration
describe("Financial management integration", () => {
    const email = `integration-${randomUUID()}@example.com`;
    const password = "TestPass123!";
    const agent = request.agent(app);

    // create and authenticate a test user
    beforeAll(async () => {
        const signupResponse = await agent.post("/signup").send({email, password});
        expect(signupResponse.status).toBe(201);

        const loginResponse = await agent.post("/login").send({email, password});
        expect(loginResponse.status).toBe(200);
    });

    test("Income and expense transactions update account balances correctly and successfully", async () => {
        // verify initial balances (which is 0 for all the cash, bank, and total)
        const initialResponse = await agent.get("/balances");

        expect(initialResponse.status).toBe(200);
        expect(initialResponse.body.bankBalance).toBe(0);
        expect(initialResponse.body.cashBalance).toBe(0);
        expect(initialResponse.body.totalBalance).toBe(0);

        // record a new income to the bank
        const incomeResponse = await agent.post("/transactions").send({
            type: "income",
            account: "bank",
            amount: 1000,
            category: "salary",
            date: "2026-12-01",
            description: "Test salary"
        });

        expect(incomeResponse.status).toBe(201);
        expect(incomeResponse.body.success).toBe(true);

        // record a new expense to the bank
        const expenseResponse = await agent.post("/transactions").send({
            type: "expense",
            account: "bank",
            amount: 200,
            category: "groceries",
            date: "2026-12-01",
            description: "Test groceries"
        });

        expect(expenseResponse.status).toBe(201);
        expect(expenseResponse.body.success).toBe(true);

        // record a new income to the cash
        const cashResponse = await agent.post("/transactions").send({
            type: "income",
            account: "cash",
            amount: 100,
            category: "side gig",
            date: "2026-12-01",
            description: "Test cash income"
        });

        expect(cashResponse.status).toBe(201);
        expect(cashResponse.body.success).toBe(true);

        // verify updated balances wit new incomes and expenses
        const balanceResponse = await agent.get("/balances");

        expect(balanceResponse.status).toBe(200);
        expect(balanceResponse.body.success).toBe(true);
        expect(balanceResponse.body.bankBalance).toBe(800);
        expect(balanceResponse.body.cashBalance).toBe(100);
        expect(balanceResponse.body.totalBalance).toBe(900);
    });

    // Delete only the test user and associated records
    afterAll(async () => {
        await User.destroy({where: { email }});
    });
});

// tests for saving goals
describe("Savings Goal Integration", () => {

    const email = `integration-${randomUUID()}@example.com`;
    const password = "TestPass123!";
    const agent = request.agent(app);

    // create and authenticate a test user
    beforeAll(async () => {
        const signupResponse = await agent.post("/signup").send({email, password});
        expect(signupResponse.status).toBe(201);

        const loginResponse = await agent.post("/login").send({email, password});
        expect(loginResponse.status).toBe(200);
    });

    test("Savings are automatically allocated to goals based on target dates", async () => {
        // create a savings goal
        const firstGoalResponse = await agent.post("/saving-goals").send({
            name: "Vacation",
            goalAmount: 800,
            targetDate: "2027-06-01"
        });

        expect(firstGoalResponse.status).toBe(201);
        expect(firstGoalResponse.body.success).toBe(true);

        // create a savings goal, but with the earlier date compared to the one we just created
        const secondGoalResponse = await agent.post("/saving-goals").send({
            name: "Emergency Fund",
            goalAmount: 500,
            targetDate: "2027-03-01"
        });

        expect(secondGoalResponse.status).toBe(201);
        expect(secondGoalResponse.body.success).toBe(true);

        // record a new income to the bank
        const incomeResponse = await agent.post("/transactions").send({
            type: "income",
            account: "bank",
            amount: 1000,
            category: "salary",
            date: "2026-12-01",
            description: "Test salary"
        });

        expect(incomeResponse.status).toBe(201);

        // record a new expense tothe bank
        const expenseResponse = await agent.post("/transactions").send({
            type: "expense",
            account: "bank",
            amount: 200,
            category: "groceries",
            date: "2026-12-01",
            description: "Test groceries"
        });

        expect(expenseResponse.status).toBe(201);

        // retrieve savings goals
        const goalsResponse = await agent.get("/saving-goals");

        expect(goalsResponse.status).toBe(200);
        expect(goalsResponse.body.success).toBe(true);
        expect(goalsResponse.body.totalSavings).toBe(800);
        expect(goalsResponse.body.goals).toHaveLength(2);

        const goals = goalsResponse.body.goals;

        // verify allocation priority - the early data comes first
        expect(goals[0].name).toBe("Emergency Fund");
        expect(goals[0].allocatedSavings).toBe(500);
        expect(goals[0].remaining).toBe(0);
        expect(goals[0].progress).toBe(100);

        // verify allocation to the remaining goal
        expect(goals[1].name).toBe("Vacation");
        expect(goals[1].allocatedSavings).toBe(300);
        expect(goals[1].remaining).toBe(500);
        expect(goals[1].progress).toBeCloseTo(37.5);
    });

    // delete the generated test user
    afterAll(async () => {
        await User.destroy({where: { email }});
    });
});

// tests for the transaction searches
describe("Transaction Search Integration", () => {
    const email = `integration-${randomUUID()}@example.com`;
    const password = "TestPass123!";
    const agent = request.agent(app);

    // create and authenticate a test user
    beforeAll(async () => {
        const signupResponse = await agent.post("/signup").send({email, password});
        expect(signupResponse.status).toBe(201);

        const loginResponse = await agent.post("/login").send({email, password});
        expect(loginResponse.status).toBe(200);

        // sample transactions
        const transactions = [
            {
                type: "income",
                account: "bank",
                amount: 1000,
                category: "salary",
                date: "2026-12-01"
            },
            {
                type: "expense",
                account: "bank",
                amount: 200,
                category: "groceries",
                date: "2026-12-02"
            },
            {
                type: "expense",
                account: "cash",
                amount: 50,
                category: "groceries",
                date: "2026-12-03"
            },
            {
                type: "expense",
                account: "bank",
                amount: 100,
                category: "shopping",
                date: "2026-12-04"
            }
        ];

        // store transactions in the database
        for (const transaction of transactions) {
            const response = await agent.post("/transactions").send(transaction);
            expect(response.status).toBe(201);
        }
    });

    // search by transaction type
    test("Search the transactions of the selected type", async () => {
        const response = await agent.get("/transactions/search").query({ type: "expense" });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.transactions).toHaveLength(3);
        expect(response.body.transactions.every(transaction => transaction.type === "expense")).toBe(true);
    });

    // search by category
    test("Search transactions by category", async () => {
        const response = await agent.get("/transactions/search").query({
                type: "expense",
                category: "groceries"
            });

        expect(response.status).toBe(200);
        expect(response.body.transactions).toHaveLength(2);
        expect(response.body.transactions.every(transaction => transaction.category === "groceries")).toBe(true);
    });

    // search by date range
    test("Search transactions by date range", async () => {
        const response = await agent.get("/transactions/search").query({
                type: "expense",
                startDate: "2026-12-02",
                endDate: "2026-12-03"
            });

        expect(response.status).toBe(200);
        expect(response.body.transactions).toHaveLength(2);
        expect(response.body.transactions.map(transaction => transaction.date)).toEqual(["2026-12-03", "2026-12-02"]);
    });

    // search by amount range
    test("Search transactions by amount range", async () => {
        const response = await agent.get("/transactions/search").query({
                type: "expense",
                minAmount: 100,
                maxAmount: 200
            });

        expect(response.status).toBe(200);
        expect(response.body.transactions).toHaveLength(2);
        expect(response.body.transactions.map(transaction => Number(transaction.amount))).toEqual(expect.arrayContaining([100, 200]));
    });

    // search with no matching transactions
    test("Search returns an empty array when no transactions match", async () => {
        const response = await agent.get("/transactions/search").query({
                type: "expense",
                category: "transportation"
            });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.transactions).toEqual([]);
    });

    // delete the generated test user
    afterAll(async () => {
        await User.destroy({
            where: { email }
        });
    });
});

// tests for logout
describe("Logout Integration", () => {
    const email = `integration-${randomUUID()}@example.com`;
    const password = "TestPass123!";
    const agent = request.agent(app);

    // create and authenticate a test user
    beforeAll(async () => {
        const signupResponse = await agent.post("/signup").send({email, password});
        expect(signupResponse.status).toBe(201);

        const loginResponse = await agent.post("/login").send({email, password});
        expect(loginResponse.status).toBe(200);
    });

    test("Logout destroys the session and prevents unauthorized access", async () => {
        // verify access before logout by retiriving the personal info
        const beforeLogout = await agent.get("/personal-info");
        expect(beforeLogout.status).toBe(200);

        // log out
        const logoutResponse = await agent.post("/logout");

        expect(logoutResponse.status).toBe(200);
        expect(logoutResponse.body.success).toBe(true);

        // try to access personal information after logging out -> expect to fail
        const personalInfoResponse = await agent.get("/personal-info");

        expect(personalInfoResponse.status).toBe(401);
        expect(personalInfoResponse.body.success).toBe(false);

        // try to access account balances -> expect to fail
        const balanceResponse = await agent.get("/balances");
        expect(balanceResponse.status).toBe(401);

        // try to access savings goals -> expect to fail
        const goalsResponse = await agent.get("/saving-goals");
        expect(goalsResponse.status).toBe(401);

        // log in again
        const loginResponse = await agent.post("/login").send({email, password});
        expect(loginResponse.status).toBe(200);

        // make sure that now you can access to the personal info after logging in again
        const afterLogin = await agent.get("/personal-info");

        expect(afterLogin.status).toBe(200);
        expect(afterLogin.body.personalInfo.email).toBe(email);
    });

    // delete the generated test user
    afterAll(async () => {
        await User.destroy({where: { email }});
    });
});

// tests for the consistence of the user and the session
describe("User Data Isolation Integration", () => {
    const emailA = `integration-${randomUUID()}@example.com`;
    const emailB = `integration-${randomUUID()}@example.com`;
    const password = "TestPass123!";

    // keep separate login sessions
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    // create and authenticate both users
    beforeAll(async () => {
        const users = [{ agent: agentA, email: emailA }, { agent: agentB, email: emailB }];

        for (const user of users) {
            const signupResponse = await user.agent.post("/signup").send({email: user.email, password});
            expect(signupResponse.status).toBe(201);

            const loginResponse = await user.agent.post("/login").send({email: user.email, password});
            expect(loginResponse.status).toBe(200);
        }
    });

    // verify personal information isolation
    test("Users can only access and update their own personal information", async () => {
        const updateResponse = await agentA.put("/personal-info").send({fName: "User A"});
        expect(updateResponse.status).toBe(200);

        const responseA = await agentA.get("/personal-info");
        const responseB = await agentB.get("/personal-info");

        expect(responseA.status).toBe(200);
        expect(responseB.status).toBe(200);

        // responce for userA
        expect(responseA.body.personalInfo.email).toBe(emailA);
        expect(responseA.body.personalInfo.fName).toBe("User A");

        // responce for userB
        expect(responseB.body.personalInfo.email).toBe(emailB);
        expect(responseB.body.personalInfo.fName).toBeNull();
    });

    // verify transaction and balance isolation
    test("Transactions and balances are isolated between users", async () => {
        const transactionResponse = await agentA.post("/transactions").send({
            type: "income",
            account: "bank",
            amount: 1000,
            category: "salary",
            date: "2026-12-01"
        });
        expect(transactionResponse.status).toBe(201);

        const balanceA = await agentA.get("/balances");
        const balanceB = await agentB.get("/balances");

        expect(balanceA.status).toBe(200);
        expect(balanceB.status).toBe(200);

        // banalce for UserA
        expect(balanceA.body.totalBalance).toBe(1000);
        // balance for UserB
        expect(balanceB.body.totalBalance).toBe(0);

        const searchA = await agentA.get("/transactions/search").query({ type: "income" });
        const searchB = await agentB.get("/transactions/search").query({ type: "income" });

        expect(searchA.status).toBe(200);
        expect(searchB.status).toBe(200);

        // search result for userA - 1 transaction
        expect(searchA.body.transactions).toHaveLength(1);
        // search result for userB - no transaction
        expect(searchB.body.transactions).toHaveLength(0);
    });

    // verify savings goal isolation
    test("Users can only retrieve their own savings goals", async () => {
        const goalResponse = await agentA.post("/saving-goals").send({
            name: "Vacation",
            goalAmount: 500,
            targetDate: "2027-06-01"
        });

        expect(goalResponse.status).toBe(201);

        const goalsA = await agentA.get("/saving-goals");
        const goalsB = await agentB.get("/saving-goals");

        expect(goalsA.status).toBe(200);
        expect(goalsB.status).toBe(200);

        // goal for userA
        expect(goalsA.body.goals).toHaveLength(1);
        expect(goalsA.body.goals[0].name).toBe("Vacation");
        // goal for userB
        expect(goalsB.body.goals).toHaveLength(0);
    });

    // delete the generated test users
    afterAll(async () => {
        await User.destroy({where: { email: emailA }});
        await User.destroy({where: { email: emailB }});
    });
});

// tests for error handlings
describe("Error Handling Integration", () => {
    const email = `integration-${randomUUID()}@example.com`;
    const password = "TestPass123!";
    const agent = request.agent(app);

    // create and authenticate a test user
    beforeAll(async () => {
        const signupResponse = await agent.post("/signup").send({email, password});
        expect(signupResponse.status).toBe(201);

        const loginResponse = await agent.post("/login").send({email, password});
        expect(loginResponse.status).toBe(200);
    });

    // reject duplicate account registration
    test("Signup rejects an already registered email", async () => {
        const response = await request(app).post("/signup").send({email, password});

        expect(response.status).toBe(409);
        expect(response.body.success).toBe(false);
        const count = await User.count({where: { email }});
        expect(count).toBe(1);
    });

    // reject missing signup information
    test("Signup rejects missing required information", async () => {
        const response = await request(app).post("/signup").send({email: ""});

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    // reject incorrect passwords for login
    test("Login rejects an incorrect password", async () => {
        const unauthorizedAgent = request.agent(app);
        const response = await unauthorizedAgent.post("/login").send({email, password: "IncorrectPassword"});

        expect(response.status).toBe(401);
        expect(response.body.success).toBe(false);

        // verify that unsuccessful login does not grant access
        const personalInfoResponse = await unauthorizedAgent.get("/personal-info");
        expect(personalInfoResponse.status).toBe(401);
    });

    // reject invalid transaction amounts
    test("Transactions reject zero and negative amounts", async () => {
        const response = await agent.post("/transactions").send({
            type: "income",
            account: "bank",
            amount: -100,
            category: "salary",
            date: "2026-12-01"
        });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        
        // verify that rejected transactions did not affect balances
        const balanceResponse = await agent.get("/balances");
        expect(balanceResponse.status).toBe(200);
        expect(balanceResponse.body.totalBalance).toBe(0);
    });

    // reject incompatible transaction categories (income does not have groceries as a category)
    test("Transactions reject incompatible categories", async () => {
        const response = await agent.post("/transactions").send({
            type: "income",
            account: "bank",
            amount: 100,
            category: "groceries",
            date: "2026-12-01"
        });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    // reject invalid savings goal amounts
    test("Savings goals reject zero and negative amounts", async () => {  
        const response = await agent.post("/saving-goals").send({
            name: "Invalid Goal",
            goalAmount: -100,
            targetDate: "2027-06-01"
        });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);

        // verify that invalid goals were not stored
        const goalsResponse = await agent.get("/saving-goals");
        expect(goalsResponse.status).toBe(200);
        expect(goalsResponse.body.goals).toHaveLength(0);
    });

    // reject invalid transaction search ranges
    test("Transaction search rejects an invalid amount range", async () => {
        const response = await agent.get("/transactions/search").query({
                type: "expense",
                minAmount: 500,
                maxAmount: 100
            });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    // delete the generated test user
    afterAll(async () => {
        await User.destroy({where: { email }});
    });
});