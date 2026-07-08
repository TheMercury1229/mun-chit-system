import nodemailer from "nodemailer";

const createEmailTemplate = (
  portfolio,
  committee,
  username,
  password,
  role
) => {
  return {
    subject: "Your PICT MUN Portfolio & Chit System Credentials",
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      
      <!-- Greeting -->
      <p>Greetings from <strong>PICT MUN</strong>! We’re excited to have you on board for this year's conference.</p>
      
      <!-- Portfolio & Committee -->
      <p>We are pleased to inform you that you have been assigned the following:</p>
      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 15px 0;">
        <p><strong>Portfolio:</strong> ${portfolio}</p>
        <p><strong>Committee:</strong> ${committee}</p>
      </div>

      <!-- Chit System Credentials -->
      <p>To help streamline your experience during the conference, we have created your account on the <strong>PICT MUN Chit System</strong>. Please find your login details below:</p>
      <div style="background-color: #f1f1f1; padding: 15px; border-radius: 5px; margin: 15px 0;">
        <p><strong>Username:</strong> ${username}</p>
        <p><strong>Password:</strong> ${password}</p>
        <p><strong>Role:</strong> ${role}</p>
      </div>
      <!-- Closing -->
      <p>We look forward to seeing you at the conference!</p>
      <p>Best regards,<br><strong>Team PICT MUN</strong></p>
      <p>For any questions or concerns, please contact us at <a href="mailto:pictmun@gmail.com">pictmun@gmail.com</a>.</p>
    </div>
    `,
  };
};

let smtpIndex = 0; // keeps track of which account to use next

export const sendCredentialsEmail = async (
  email,
  portfolio,
  committee,
  username,
  password,
  role
) => {
  // Collect SMTP accounts from env variables
  const smtpAccounts = [];
  let counter = 1;
  while (
    process.env[`SMTP_USER_${counter}`] &&
    process.env[`SMTP_PASS_${counter}`]
  ) {
    smtpAccounts.push({
      user: process.env[`SMTP_USER_${counter}`],
      pass: process.env[`SMTP_PASS_${counter}`],
    });
    counter++;
  }

  if (smtpAccounts.length === 0) {
    throw new Error("No SMTP accounts configured in environment variables");
  }

  // Pick the account based on round-robin
  const account = smtpAccounts[smtpIndex];
  smtpIndex = (smtpIndex + 1) % smtpAccounts.length;

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: account.user,
      pass: account.pass,
    },
  });

  const emailContent = createEmailTemplate(
    portfolio,
    committee,
    username,
    password,
    role
  );

  if (!emailContent || !emailContent.subject || !emailContent.html) {
    throw new Error("Invalid email content");
  }

  if (!email || !email.includes("@")) {
    throw new Error("Invalid email address");
  }

  await transporter.verify();
  return transporter.sendMail({
    from: process.env.SMTP_FROM || account.user,
    to: email,
    subject: emailContent.subject,
    html: emailContent.html,
  });
};
