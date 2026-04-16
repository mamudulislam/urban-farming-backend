const router = require("express").Router();
const { z } = require("zod");
const rateLimit = require("express-rate-limit");
const xss = require("xss");
const authMiddleware = require("../middleware/auth");
const { apiResponse, apiError, paginatedResponse } = require("../middleware/response");
const prisma = require("../config/db");

const likeLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 30,
  message: { success: false, message: "Too many like requests, please try again later." },
});

const sensitiveActionLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 10,
  message: { success: false, message: "Too many requests, please try again later." },
});

const MAX_LIMIT = 100;

const sanitizeInput = (data) => ({
  ...data,
  title: data.title ? xss(data.title) : undefined,
  postContent: data.postContent ? xss(data.postContent) : undefined,
  category: data.category ? xss(data.category) : undefined,
});

const postSchema = z.object({
  title: z.string().min(1).max(200),
  postContent: z.string().min(1).max(5000),
  category: z.string().max(50).optional(),
});

const updatePostSchema = postSchema.partial();

const validate = (schema) => (req, res, next) => {
  try {
    schema.parse(req.body);
    next();
  } catch (error) {
    return apiError(res, "Validation failed", 400, error.errors);
  }
};

router.get("/", async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;
    const category = req.query.category;

    const where = category ? { category } : {};

    const [posts, total] = await prisma.$transaction([
      prisma.communityPost.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          _count: {
            select: { postLikes: true }
          }
        }
      }),
      prisma.communityPost.count({ where }),
    ]);

    return paginatedResponse(res, posts, page, limit, total);
  } catch (error) {
    console.error("Get posts error:", error);
    return apiError(res, "An error occurred while fetching posts", 500);
  }
});

router.get("/:id", async (req, res) => {
  try {
    const post = await prisma.communityPost.findUnique({
      where: { id: req.params.id },
      include: {
        _count: {
          select: { postLikes: true }
        }
      }
    });
    if (!post) {
      return apiError(res, "Post not found", 404);
    }
    return apiResponse(res, post);
  } catch (error) {
    console.error("Get post error:", error);
    return apiError(res, "An error occurred while fetching the post", 500);
  }
});

router.post("/", authMiddleware, validate(postSchema), async (req, res) => {
  try {
    const sanitized = sanitizeInput(req.body);
    const { title, postContent, category } = sanitized;
    const post = await prisma.communityPost.create({
      data: {
        userId: req.user.id,
        title,
        postContent,
        category,
      },
    });
    return apiResponse(res, post, "Post created", 201);
  } catch (error) {
    console.error("Create post error:", error);
    return apiError(res, "An error occurred while creating the post", 500);
  }
});

router.put("/:id", authMiddleware, validate(updatePostSchema), async (req, res) => {
  try {
    const post = await prisma.communityPost.findUnique({
      where: { id: req.params.id },
    });
    if (!post || post.userId !== req.user.id) {
      return apiError(res, "Unauthorized - you can only edit your own posts", 403);
    }

    const sanitized = sanitizeInput(req.body);
    const { title, postContent, category } = sanitized;
    const updated = await prisma.communityPost.update({
      where: { id: req.params.id },
      data: {
        ...(title && { title }),
        ...(postContent && { postContent }),
        ...(category !== undefined && { category }),
      },
    });
    return apiResponse(res, updated, "Post updated");
  } catch (error) {
    console.error("Update post error:", error);
    return apiError(res, "An error occurred while updating the post", 500);
  }
});

router.delete("/:id", sensitiveActionLimiter, authMiddleware, async (req, res) => {
  try {
    const post = await prisma.communityPost.findUnique({
      where: { id: req.params.id },
    });
    if (!post || post.userId !== req.user.id) {
      return apiError(res, "Unauthorized - you can only delete your own posts", 403);
    }

    await prisma.communityPost.delete({ where: { id: req.params.id } });
    return apiResponse(res, null, "Post deleted");
  } catch (error) {
    console.error("Delete post error:", error);
    return apiError(res, "An error occurred while deleting the post", 500);
  }
});

router.post("/:id/like", likeLimiter, authMiddleware, async (req, res) => {
  try {
    const postId = req.params.id;

    const post = await prisma.communityPost.findUnique({
      where: { id: postId },
    });
    if (!post) {
      return apiError(res, "Post not found", 404);
    }

    const existingLike = await prisma.postLike.findUnique({
      where: {
        postId_userId: {
          postId,
          userId: req.user.id
        }
      }
    });

    if (existingLike) {
      return apiError(res, "You have already liked this post", 400);
    }

    await prisma.$transaction([
      prisma.postLike.create({
        data: {
          postId,
          userId: req.user.id
        }
      }),
      prisma.communityPost.update({
        where: { id: postId },
        data: { likes: { increment: 1 } },
      })
    ]);

    const updatedPost = await prisma.communityPost.findUnique({
      where: { id: postId },
      select: { likes: true }
    });

    return apiResponse(res, { likes: updatedPost.likes }, "Post liked");
  } catch (error) {
    console.error("Like post error:", error);
    return apiError(res, "An error occurred while liking the post", 500);
  }
});

router.delete("/:id/like", authMiddleware, async (req, res) => {
  try {
    const postId = req.params.id;

    const post = await prisma.communityPost.findUnique({
      where: { id: postId },
    });
    if (!post) {
      return apiError(res, "Post not found", 404);
    }

    const existingLike = await prisma.postLike.findUnique({
      where: {
        postId_userId: {
          postId,
          userId: req.user.id
        }
      }
    });

    if (!existingLike) {
      return apiError(res, "You have not liked this post", 400);
    }

    await prisma.$transaction([
      prisma.postLike.delete({
        where: {
          postId_userId: {
            postId,
            userId: req.user.id
          }
        }
      }),
      prisma.communityPost.update({
        where: { id: postId },
        data: { likes: { decrement: 1 } },
      })
    ]);

    const updatedPost = await prisma.communityPost.findUnique({
      where: { id: postId },
      select: { likes: true }
    });

    return apiResponse(res, { likes: updatedPost.likes }, "Post unliked");
  } catch (error) {
    console.error("Unlike post error:", error);
    return apiError(res, "An error occurred while unliking the post", 500);
  }
});

module.exports = router;
