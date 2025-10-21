import { Router } from "express";
import { newPrompt } from "../controllers/user.controllers.js";

const router = Router()

router.route('/newPrompt').post(newPrompt);

export default router