import { Router } from 'express';
import { db } from '../db.js';
import { authenticate, type AuthedRequest } from '../auth.js';

const router = Router();
router.use(authenticate);

// F13: Notifications for current user
router.get('/', (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      'SELECT NotificationID, UserID, Message, Date, Status FROM Notifications WHERE UserID = ? ORDER BY Date DESC, NotificationID DESC'
    )
    .all(req.user!.UserID);
  res.json({ notifications: rows });
});

router.patch('/read-all', (req: AuthedRequest, res) => {
  db.prepare("UPDATE Notifications SET Status = 'Read' WHERE UserID = ?").run(req.user!.UserID);
  res.json({ success: true });
});

router.patch('/:id/read', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare('SELECT NotificationID FROM Notifications WHERE NotificationID = ? AND UserID = ?')
    .get(id, req.user!.UserID);
  if (!existing) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  db.prepare("UPDATE Notifications SET Status = 'Read' WHERE NotificationID = ?").run(id);
  res.json({ success: true });
});

export default router;
