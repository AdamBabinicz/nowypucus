import express, { type Express, type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { createServer, type Server } from "http";
import { storage } from "./storage";

export async function registerRoutes(app: Express): Promise<Server> {
  // Manifest wykrywalności dla autonomicznych agentów AI (specyfikacja ARD)
  // Jedno źródło prawdy: ten sam plik co w client/public i dist/public
  const resolveAiCatalogPath = (): string | null => {
    const candidates = [
      path.resolve(import.meta.dirname, "public", "ai-catalog.json"),
      path.resolve(import.meta.dirname, "..", "client", "public", "ai-catalog.json"),
      path.resolve(process.cwd(), "dist", "public", "ai-catalog.json"),
      path.resolve(process.cwd(), "client", "public", "ai-catalog.json"),
    ];
    return candidates.find((p) => fs.existsSync(p)) ?? null;
  };

  const handleAiCatalog = (_req: Request, res: Response) => {
    const filePath = resolveAiCatalogPath();
    if (!filePath) {
      return res.status(404).json({ error: "ai-catalog.json not found" });
    }
    try {
      const content = fs.readFileSync(filePath, "utf8");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.status(200).send(content);
    } catch (error) {
      console.error("Error reading ai-catalog.json:", error);
      return res.status(500).json({ error: "Failed to read ai-catalog.json" });
    }
  };

  // Endpointy dla botów i crawlerów AI
  app.get("/ai-catalog.json", handleAiCatalog);
  app.get("/.well-known/ai-catalog.json", handleAiCatalog);

  // API endpoints
  const apiRouter = express.Router();

  // Contact form submission endpoint
  apiRouter.post("/contact", async (req: Request, res: Response) => {
    try {
      const { name, email, phone, service, message } = req.body;

      // Validate required fields
      if (!name || !email || !message) {
        return res
          .status(400)
          .json({ message: "Name, email and message are required" });
      }

      // In a real implementation, we would send an email here
      // using a service like Nodemailer, SendGrid, or other email API

      // Log the contact submission for debugging
      console.log("Contact form submission:", {
        name,
        email,
        phone: phone || "Not provided",
        service: service || "Not specified",
        message,
      });

      // Return success response
      return res.status(200).json({
        success: true,
        message: "Your message has been received. We will contact you shortly.",
      });
    } catch (error) {
      console.error("Error processing contact form:", error);
      return res.status(500).json({
        success: false,
        message:
          "There was an error processing your request. Please try again later.",
      });
    }
  });

  // Add the API router with /api prefix
  app.use("/api", apiRouter);

  // Create HTTP server
  const httpServer = createServer(app);

  return httpServer;
}
