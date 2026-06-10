const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

const serviceAccount = require('./emp-management-40a60-firebase-adminsdk-fbsvc-2392695538.json');

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();
const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'Employee Management Backend Running!' });
});

// Send notification to all users
app.post('/send-notification', async (req, res) => {
  try {
    const { title, body } = req.body;

    // Get all FCM tokens from Firestore
    const usersSnapshot = await db.collection('users').get();
    const tokens = [];

    usersSnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.fcmTokens && Array.isArray(data.fcmTokens)) {
        tokens.push(...data.fcmTokens);
      }
    });

    if (tokens.length === 0) {
      return res.json({ success: true, message: 'No devices registered' });
    }

    // Send to all tokens using FCM V1 API
    const results = [];
    for (const token of tokens) {
      try {
        const result = await getMessaging().send({
          token: token,
          notification: {
            title: title,
            body: body,
          },
          android: {
            priority: 'high',
            notification: {
              channelId: 'employee_channel',
              sound: 'default',
            },
          },
          webpush: {
            notification: {
              title: title,
              body: body,
              icon: '/icons/Icon-192.png',
            },
          },
        });
        results.push({ token, success: true, result });
      } catch (err) {
        results.push({ token, success: false, error: err.message });
      }
    }

    res.json({
      success: true,
      message: `Notification sent to ${tokens.length} devices`,
      results,
    });
  } catch (error) {
    console.error('Error sending notification:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});