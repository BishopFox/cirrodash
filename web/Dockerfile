FROM node:24-alpine
WORKDIR /app

# Copy package files
COPY package*.json ./
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Expose port for Vite preview server
EXPOSE 4173

# Start the application using Vite preview
CMD ["npm", "run", "preview"]