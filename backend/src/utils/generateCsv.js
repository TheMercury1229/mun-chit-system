import fs from "fs";
import path from "path";

/**
 * Generates a CSV file with user details
 * @param {Array} users - Array of user objects with details
 * @param {string} filename - Name of the CSV file to create
 * @param {string} directory - Directory to save the file (default: uploads)
 * @returns {Promise<string>} - Full path to the created CSV file
 */
export const generateUsersCsvFile = async (
  users,
  filename,
  directory = "uploads"
) => {
  try {
    // Ensure directory exists
    if (!fs.existsSync(directory)) {
      fs.mkdirSync(directory, { recursive: true });
    }

    const fullPath = path.join(directory, filename);

    // CSV headers
    const headers = [
      "username",
      "email",
      "portfolio",
      "committee",
      "password",
      "role",
      "status",
    ];

    // Convert users data to CSV rows
    const csvRows = [
      headers.join(","), // Header row
      ...users.map((user) =>
        [
          `"${user.username || ""}"`,
          `"${user.email || ""}"`,
          `"${user.portfolio || ""}"`,
          `"${user.committee || ""}"`,
          `"${user.password || ""}"`,
          `"${user.role || ""}"`,
          `"${user.status || "unknown"}"`,
        ].join(",")
      ),
    ];

    // Write CSV content to file
    const csvContent = csvRows.join("\n");
    fs.writeFileSync(fullPath, csvContent, "utf8");

    console.log(`CSV file created successfully: ${fullPath}`);
    return fullPath;
  } catch (error) {
    console.error("Error generating CSV file:", error);
    throw new Error(`Failed to generate CSV file: ${error.message}`);
  }
};

/**
 * Generates a timestamped filename for CSV files
 * @param {string} prefix - Prefix for the filename
 * @returns {string} - Timestamped filename
 */
export const generateCsvFilename = (prefix = "bulk_users") => {
  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .replace("T", "_")
    .slice(0, -5); // Remove milliseconds and Z

  return `${prefix}_${timestamp}.csv`;
};
