require('dotenv').config();
const express = require('express');
const WebhookHandler = require('./webhook/handler');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize webhook handler
const webhookHandler = new WebhookHandler();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Root endpoint - Welcome message
app.get('/', (req, res) => {
    res.status(200).json({
        message: '🤖 WhatsApp ChatGPT Bot Server is Live!',
        status: 'running',
        description: 'Your WhatsApp ChatGPT bot is up and running successfully',
        endpoints: {
            health: '/health',
            webhook: '/webhook/whatsapp'
        },
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

// Basic health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'WhatsApp Form Bot is running',
        timestamp: new Date().toISOString()
    });
});

// System statistics endpoint
app.get('/stats', async (req, res) => {
    try {
        const MessageProcessor = require('./services/messageProcessor');
        const messageProcessor = new MessageProcessor();
        
        const systemStats = messageProcessor.getSystemStats();
        const activeSessions = messageProcessor.getActiveSessions();
        
        res.status(200).json({
            status: 'OK',
            ...systemStats,
            activeSessions: activeSessions.length,
            activeSessionsList: activeSessions
        });
    } catch (error) {
        res.status(500).json({
            status: 'ERROR',
            message: 'Failed to get statistics',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Health check with detailed status
app.get('/health/detailed', async (req, res) => {
    try {
        const MessageProcessor = require('./services/messageProcessor');
        const messageProcessor = new MessageProcessor();
        
        const healthStatus = await messageProcessor.healthCheck();
        
        res.status(healthStatus.status === 'healthy' ? 200 : 503).json(healthStatus);
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            timestamp: new Date().toISOString(),
            error: error.message
        });
    }
});

// Webhook routes
app.get('/webhook/whatsapp', (req, res) => {
    webhookHandler.verifyWebhook(req, res);
});

app.post('/webhook/whatsapp', (req, res) => {
    webhookHandler.handleMessage(req, res);
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    res.status(500).json({
        error: 'Internal Server Error',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.originalUrl} not found`
    });
});

// Start server only if not in test environment
if (process.env.NODE_ENV !== 'test') {
    app.listen(PORT, () => {
        console.log(`WhatsApp ChatGPT Bot server is running on port ${PORT}`);
        console.log(`Health check available at: http://localhost:${PORT}/health`);
        console.log(`Webhook endpoint at: http://localhost:${PORT}/webhook/whatsapp`);
    });
}

module.exports = app;