import {Router} from "express";
import { createPod, waitForPodReady } from '../kubernetes/pod.js';
import { createService } from '../kubernetes/service.js';
import { v7 as uuid } from 'uuid';
import {createSandboxKey} from "../config/redis.js"
import {authMiddleware} from "../middleware/auth.middleware.js";
import Project from "../models/project.model.js";

const sandboxRouter = Router();

sandboxRouter.post('/project', authMiddleware, async (req, res) => {
    const {title} = req.body;
    const newProject = new Project({
        title,
        user: req.user.id,
    });

    await newProject.save();

    return res.status(201).json({
        message: 'Project created successfully',
        project: newProject,
    });
});

sandboxRouter.post('/start', authMiddleware, async (req, res) => {

    const projectId = req.body.projectId;

    // verify that the project belongs to the authenticated user
    const project = await Project.findOne({ _id: projectId, user: req.user.id });

    if (!project) {
        return res.status(404).json({
            message: 'Project not found',
            status: 'error',
        });
    }

    const sandboxId = uuid();

    try {
        await Promise.all([
            createPod(sandboxId,projectId),
            createService(sandboxId),
            createSandboxKey(sandboxId),
        ]);
        await waitForPodReady(sandboxId);
    } catch (error) {
        console.error(`Failed to start sandbox ${sandboxId}:`, error);
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Failed to start sandbox',
            status: 'error',
        });
    }

    return res.status(201).json({
        message: 'Sandbox enviroment created successfully',
        sandboxId,
        previewUrl: `http://${sandboxId}.preview.localhost`,
    });
});

sandboxRouter.get('/projects', authMiddleware, async (req, res) => {
    const projects = await Project.find({ user: req.user.id });

    return res.status(200).json({
        message: 'Projects retrieved successfully',
        projects,
    });
});

export default sandboxRouter;