import prisma from "../db/prisma.js";
import bcrypt from "bcryptjs";
import pkg from "@prisma/client";
import { getReceiverSocketId, io } from "../socket/socket.js";
import fs from "fs";
import path from "path";
import { upload } from "../utils/fileUpload.js";
import { processCsvData } from "../utils/processCsv.js";
import { sendCredentialsEmail } from "../utils/sendMail.js";
import {
  generateUsersCsvFile,
  generateCsvFilename,
} from "../utils/generateCsv.js";
const { Role } = pkg;

export const signup = async (req, res) => {
  try {
    const { username, password, portfolio, role, committee } = req.body;
    // Check if username and password are provided
    if (!username || !password || !portfolio || !committee) {
      return res.status(400).json({ message: "All fields are required" });
    }
    // Check if user already exists
    const user = await prisma.user.findUnique({
      where: {
        username,
      },
    });
    if (user) {
      return res.status(400).json({ message: "User already exists" });
    }
    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);
    // Create a user
    const userRole = Object.values(Role).includes(role) ? role : Role.DELEGATE;
    const newUser = await prisma.user.create({
      data: {
        username,
        password: hashedPassword,
        portfolio,
        role: userRole,
        committee,
      },
    });
    if (newUser) {
      res.status(201).json({
        id: newUser.id,
        username: newUser.username,
        portfolio: newUser.portfolio,
        role: newUser.role,
        committee: newUser.committee,
        message: "User created successfully",
      });
    }
  } catch (error) {
    console.error("Error in signup:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const updateMessageStatus = async (req, res) => {
  const { id: messageId } = req.params;
  const { score, status } = req.body;

  try {
    const updatedMessage = await prisma.message.update({
      where: { id: messageId, isViaEB: true },
      data: { status: status, score },
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            portfolio: true,
          },
        },
      },
    });

    const findConversation = await prisma.conversation.findFirst({
      where: { id: updatedMessage.conversationId },
      include: {
        participants: {
          select: {
            id: true,
            username: true,
            portfolio: true,
          },
        },
        messages: {
          include: {
            sender: {
              select: {
                id: true,
                username: true,
                portfolio: true,
              },
            },
          },
        },
      },
    });

    if (!findConversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    let socketPayload = {};
    if (findConversation.messages.length == 1) {
      socketPayload = {
        id: findConversation.id,
        messages: findConversation.messages,
        participants: findConversation.participants,
      };
    } else {
      socketPayload = {
        id: updatedMessage.id,
        status: updatedMessage.status,
        score: updatedMessage.score,
        conversationId: updatedMessage.conversationId,
        body: updatedMessage.body,
        createdAt: updatedMessage.createdAt,
        sender: {
          id: updatedMessage.sender.id,
          username: updatedMessage.sender.username,
          portfolio: updatedMessage.sender.portfolio,
        },
        isViaEB: updatedMessage.isViaEB,
      };
    }
    // Build the payload for socket events
    // Emit to all relevant parties
    const receiverId = findConversation.participantIds.find(
      (id) => id !== updatedMessage.senderId
    );

    // Emit to receiver
    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit(
        "messageStatusUpdated",
        JSON.stringify(socketPayload)
      );
    }

    // Emit to sender
    // const senderSocketId = getReceiverSocketId(updatedMessage.senderId);
    // if (senderSocketId) {
    //   io.to(senderSocketId).emit(
    //     "messageStatusUpdated",
    //     JSON.stringify(socketPayload)
    //   );
    // }

    // If message is approved, also emit to EB users
    if (status === "APPROVED") {
      // Find all EB users for the same committee
      const ebUsers = await prisma.user.findMany({
        where: {
          role: "EB",
          committee: req.user.committee,
        },
      });

      // Emit to all EB users
      ebUsers.forEach((ebUser) => {
        const ebSocketId = getReceiverSocketId(ebUser.id);
        if (ebSocketId) {
          io.to(ebSocketId).emit(
            "messageStatusUpdated",
            JSON.stringify(socketPayload)
          );
        }
      });
    }

    res.status(200).json({
      message: "Message status updated successfully",
      data: socketPayload,
    });
  } catch (error) {
    console.error("Error in updateMessageStatus:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const getAllMessages = async (req, res) => {
  try {
    // Fetch conversations with pending messages
    const conversationsWithPendingMessages = await prisma.conversation.findMany(
      {
        where: {
          messages: {
            some: {
              isViaEB: true,
            },
          },
        },
        include: {
          participants: {
            select: {
              id: true,
              username: true, // Include participant's username
            },
          },
          messages: {
            where: {
              isViaEB: true,
            },
            include: {
              sender: {
                select: {
                  id: true,
                  username: true, // Include sender's username
                  portfolio: true,
                },
              },
            },
          },
        },
      }
    );

    // Format conversations to include receiver information
    const formattedConversations = await Promise.all(
      conversationsWithPendingMessages.map(async (conversation) => {
        // Determine the sender ID from the first message
        const senderId = conversation.messages[0]?.sender.id;

        // Find the receiver ID from participants
        const receiverId = conversation.participantIds.find(
          (participant) => participant !== senderId
        );

        if (!receiverId) return null; // Skip if receiver ID is not found

        // Fetch receiver details
        const receiver = await prisma.user.findUnique({
          where: { id: receiverId },
          select: {
            id: true,
            username: true,
            portfolio: true,
            committee: true,
          },
        });

        // Ensure receiver and portfolio match
        if (!receiver || receiver.committee !== req.user.committee) {
          return null; // Skip if receiver is invalid or portfolio doesn't match
        }

        // Return formatted conversation
        return {
          conversationId: conversation.id,
          messages: conversation.messages,
          receiver,
          sender: {
            id: senderId,
            username: conversation.messages[0]?.sender.username,
            portfolio: conversation.messages[0]?.sender.portfolio,
          },
        };
      })
    );

    // Filter out null results
    const validConversations = formattedConversations.filter(Boolean);

    res.status(200).json({ success: true, conversations: validConversations });
  } catch (error) {
    console.error("Error in getAllMessages:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getMessageFromId = async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch the conversation by ID
    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: {
            createdAt: "asc", // Order messages by creation time (ascending)
          },
          include: {
            sender: {
              select: {
                id: true,
                username: true, // Include the sender's username
                portfolio: true,
              },
            },
          },
        },
      },
    });

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    // Format messages to include receiver details
    const formattedMessages = await Promise.all(
      conversation.messages.map(async (message) => {
        const senderId = message.sender.id;

        // Determine receiver ID (participant other than the sender)
        const receiverId = conversation.participantIds.find(
          (participant) => participant !== senderId
        );

        if (!receiverId) return null; // Skip if receiver ID is not found

        // Fetch receiver details
        const receiver = await prisma.user.findUnique({
          where: { id: receiverId },
          select: {
            id: true,
            username: true,
            portfolio: true,
          },
        });

        return {
          ...message,
          receiver,
          sender: {
            id: senderId,
            username: message.sender.username,
            portfolio: message.sender.portfolio,
          },
        };
      })
    );

    // Filter out null messages
    const validMessages = formattedMessages.filter(Boolean);

    // Prepare the final formatted conversation
    const formattedConversation = {
      conversationId: conversation.id,
      messages: validMessages,
      createdAt: conversation.messages[0]?.createdAt,
    };

    res
      .status(200)
      .json({ success: true, conversation: formattedConversation });
  } catch (error) {
    console.error("Error in getMessageFromId:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getAllMarks = async (req, res) => {
  try {
    const userCommittee = req.user.committee;
    console.log("User committee:", userCommittee);
    // Find all delegates with the same committee
    const findDelegatesWithSameCommittee = await prisma.user.findMany({
      where: {
        committee: userCommittee,
        role: "DELEGATE",
      },
    });
    console.log("Delegates found:", findDelegatesWithSameCommittee);
    if (findDelegatesWithSameCommittee) {
      // Calculate total number of messages and total score for each delegate
      const delegateMarks = await Promise.all(
        findDelegatesWithSameCommittee.map(async (delegate) => {
          const totalMessages = await prisma.message.count({
            where: {
              senderId: delegate.id,
              status: "APPROVED",
              isViaEB: true,
            },
          });

          const totalScore = await prisma.message.aggregate({
            _sum: {
              score: true,
            },
            where: {
              senderId: delegate.id,
              status: "APPROVED",
              isViaEB: true,
            },
          });

          return {
            delegateId: delegate.id,
            portfolio: delegate.portfolio,
            username: delegate.username,
            totalMessages,
            totalScore: totalScore._sum.score || 0,
          };
        })
      );

      console.log("Delegate marks:", delegateMarks);

      return res.status(200).json({
        success: true,
        message: "Marks fetched successfully",
        data: delegateMarks,
      });
    } else {
      return res.status(404).json({ message: "No delegates found" });
    }
  } catch (error) {
    console.log("Error in getAllMarks:", error);
    console.error("Error in getAllMarks:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const createBulkUsers = async (req, res) => {
  let filePath = null;

  try {
    // Only ADMIN can do this
    if (req.user.role !== "ADMIN") {
      return res.status(403).json({
        message: "You do not have permission to perform this action",
      });
    }

    upload.single("csvFile")(req, res, async (err) => {
      if (err) {
        return res.status(400).json({
          message: "File upload error",
          error: err.message,
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "No CSV file uploaded",
        });
      }

      filePath = req.file.path;

      try {
        // Parse CSV
        const { users, errors } = await processCsvData(filePath);

        if (errors.length > 0) {
          return res.status(400).json({
            message: "CSV validation errors",
            errors,
          });
        }

        if (users.length === 0) {
          return res.status(400).json({
            message: "No valid users found in CSV",
          });
        }

        const results = {
          successful: [],
          failed: [],
        };

        // Array to store all user details for CSV
        const allUserDetails = [];

        // Process users one by one
        for (const userData of users) {
          try {
            // Check if user already exists
            const existingUser = await prisma.user.findUnique({
              where: { username: userData.username },
            });

            if (existingUser) {
              const failedUser = {
                username: userData.username,
                email: userData.email,
                error: "User already exists",
              };
              results.failed.push(failedUser);

              // Add to CSV data with failure status
              allUserDetails.push({
                username: userData.username,
                email: userData.email,
                portfolio: userData.portfolio,
                committee: userData.committee,
                password: userData.password, // Keep original password for CSV
                role: userData.role,
                status: "failed - user already exists",
              });
              continue;
            }

            // First attempt to send the email
            // await sendCredentialsEmail(
            //   userData.email,
            //   userData.portfolio,
            //   userData.committee,
            //   userData.username,
            //   userData.password, // plain password
            //   userData.role
            // );

            // If email succeeds, hash password + create user
            const hashedPassword = await bcrypt.hash(userData.password, 10);

            const newUser = await prisma.user.create({
              data: {
                username: userData.username,
                password: hashedPassword,
                portfolio: userData.portfolio,
                role: userData.role,
                committee: userData.committee,
              },
            });

            const successfulUser = {
              id: newUser.id,
              username: newUser.username,
              email: userData.email,
              portfolio: newUser.portfolio,
              role: newUser.role,
              committee: newUser.committee,
            };
            results.successful.push(successfulUser);

            // Add to CSV data with success status
            allUserDetails.push({
              username: userData.username,
              email: userData.email,
              portfolio: userData.portfolio,
              committee: userData.committee,
              password: userData.password, // Keep original password for CSV
              role: userData.role,
              status: "success",
            });
          } catch (err) {
            const failedUser = {
              username: userData.username,
              email: userData.email,
              error: err.message || "Failed to create user/send email",
            };
            results.failed.push(failedUser);

            // Add to CSV data with failure status
            allUserDetails.push({
              username: userData.username,
              email: userData.email,
              portfolio: userData.portfolio,
              committee: userData.committee,
              password: userData.password, // Keep original password for CSV
              role: userData.role,
              status: `failed - ${
                err.message || "Failed to create user/send email"
              }`,
            });
          }

          // Add delay (random 5–15s)
          // await delay(Math.floor(Math.random() * (15000 - 5000 + 1)) + 5000);
        }

        // Generate CSV file with all user details
        let csvFilePath = null;
        try {
          const csvFilename = generateCsvFilename("bulk_users_result");
          csvFilePath = await generateUsersCsvFile(allUserDetails, csvFilename);
          console.log(`User details saved to CSV: ${csvFilePath}`);
        } catch (csvError) {
          console.error("Error generating CSV file:", csvError);
          // Continue execution even if CSV generation fails
        }

        // Delete uploaded CSV after processing
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }

        // Send summary response
        res.status(200).json({
          message: "Bulk user creation completed",
          summary: {
            total: users.length,
            successful: results.successful.length,
            failed: results.failed.length,
          },
          results,
          csvFile: csvFilePath
            ? {
                path: csvFilePath,
                filename: csvFilePath.split(/[/\\]/).pop(), // Extract filename from path
              }
            : null,
        });
      } catch (processingError) {
        console.error("Error processing CSV:", processingError);
        res.status(500).json({
          message: "Error processing CSV file",
          error: processingError.message,
        });
      }
    });
  } catch (error) {
    console.error("Error in bulk user creation:", error);
    res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  } finally {
    // Cleanup leftover CSV if any
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (cleanupError) {
        console.error("Error deleting CSV file:", cleanupError);
      }
    }
  }
};

// Stream a generated CSV file to the client
// export const downloadCsv = async (req, res) => {
//   try {
//     // Only ADMIN can do this
//     if (!req.user || req.user.role !== "ADMIN") {
//       return res
//         .status(403)
//         .json({ message: "You do not have permission to perform this action" });
//     }

//     const { filename } = req.params;
//     if (!filename || !filename.endsWith(".csv")) {
//       return res.status(400).json({ message: "Invalid filename" });
//     }

//     // Prevent path traversal
//     const uploadsDir = path.resolve("uploads");
//     const resolvedPath = path.resolve(uploadsDir, filename);
//     if (!resolvedPath.startsWith(uploadsDir)) {
//       return res.status(400).json({ message: "Invalid path" });
//     }

//     if (!fs.existsSync(resolvedPath)) {
//       return res.status(404).json({ message: "File not found" });
//     }

//     res.setHeader("Content-Type", "text/csv");
//     res.setHeader(
//       "Content-Disposition",
//       `attachment; filename="${path.basename(resolvedPath)}"`
//     );

//     const stream = fs.createReadStream(resolvedPath);
//     stream.on("error", () => {
//       return res.status(500).end();
//     });
//     stream.pipe(res);
//   } catch (error) {
//     console.error("Error in downloadCsv:", error);
//     res.status(500).json({ message: "Internal server error" });
//   }
// };
