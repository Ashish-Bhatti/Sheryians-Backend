import { Router } from 'express';
import User from '../models/user.model.js';
import passport from 'passport';
import {sendAuthNotification} from '../config/mq.js'
import jwt from 'jsonwebtoken';

const authRouter = Router();
const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

authRouter.get('/google', passport.authenticate('google', {
    session: false,
    scope: ['profile', 'email'] }));

authRouter.get('/google/callback', passport.authenticate('google', {
    session: false,
    failureRedirect: `${frontendUrl}/login?error=google`,
}), async (req, res) => {
    try {
        const { id, displayName, emails, photos } = req.user;
        let user = await User.findOne({ googleId: id });


        if (!user) {
            user = new User({
                googleId: id,
                name: displayName,
                email: emails[0].value,
                avatar: photos[0].value,
            });
            await user.save();
        }

          await sendAuthNotification({
            userId: user._id,
            action: 'google_login',
            timestamp: new Date().toISOString(),
            email: emails[0].value,
        }); // Send notification to RabbitMQ queue

        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 1000,
        });
        res.redirect(frontendUrl);

        // res.send('Google login successful');
    } catch (error) {
        console.log('Error during Google authentication', error);
        res.redirect(`${frontendUrl}/login?error=google`);
    }
});

export default authRouter;
