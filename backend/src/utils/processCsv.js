import pkg from "@prisma/client";
import fs from "fs";
import csv from "csv-parser";
const { Role } = pkg;
const generatePassword = (length = 6) => {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let password = "";
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

export const processCsvData = async (filePath) => {
  return new Promise((resolve, reject) => {
    console.log("Processing CSV file:", filePath);
    const users = [];
    const errors = [];
    let lineNumber = 1;

    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (row) => {
        lineNumber++;
        console.log("Processing line:", lineNumber, row);
        // Validate required fields
        if ("﻿committee" in row) {
          row.committee = row["﻿committee"];
          delete row["﻿committee"];
        }
        if ("﻿portfolio" in row) {
          row.portfolio = row["﻿portfolio"];
          delete row["﻿portfolio"];
        }
        if ("﻿role" in row) {
          row.role = row["﻿role"];
          delete row["﻿role"];
        }
        if ("﻿email" in row) {
          row.email = row["﻿email"];
          delete row["﻿email"];
        }
        const committee = row.committee?.trim();
        const portfolio = row.portfolio?.trim();
        const role = row.role?.trim().toUpperCase();
        const email = row.email?.trim();

        if (!committee || !portfolio || !role || !email) {
          errors.push(
            `Line ${lineNumber}: Missing required fields (committee, portfolio, role, email)`
          );
          return;
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
          errors.push(`Line ${lineNumber}: Invalid email format - ${email}`);
          return;
        }

        // Validate role
        if (!Object.values(Role).includes(role.toUpperCase())) {
          errors.push(`Line ${lineNumber}: Invalid role - ${role}`);
          return;
        }

        users.push({
          committee,
          portfolio,
          role: role.toUpperCase(),
          email,
          username: `${portfolio}-${committee}`
            .toLowerCase()
            .replace(/\s+/g, "-"),
          password: generatePassword(),
        });
      })
      .on("end", () => {
        resolve({ users, errors });
      })
      .on("error", reject);
  });
};
