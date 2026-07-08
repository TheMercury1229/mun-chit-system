# Use an official Node.js image
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package.json and lockfile
COPY package.json ./ 

# Install dependencies using pnpm
RUN npm install -g pnpm && pnpm install

# Copy the rest of the application
COPY . .

# Build Prisma Client (if needed)
RUN npx prisma generate --schema=./prisma/schema.prisma

# Expose port (adjust based on your server config)
EXPOSE 5000

# Start the applicationd
CMD ["pnpm", "start"]
