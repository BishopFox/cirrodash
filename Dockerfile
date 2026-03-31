# Build stage
FROM rust:alpine AS builder

# Install build dependencies
RUN apk add --no-cache build-base cargo-zigbuild openssl-dev perl nodejs npm

# Set working directory
WORKDIR /build

# Copy all files
COPY . .

# Build Rust binary with musl target for static linking with musl target for static linking
RUN cargo zigbuild --profile dist --target x86_64-unknown-linux-musl

# Runtime stage - scratch for minimal image stage - scratch for minimal image
FROM scratch

# Copy the binary from builder
COPY --from=builder /build/target/x86_64-unknown-linux-musl/dist/cirro-dash /cirro-dash

EXPOSE 6769

# Set the entrypoint
ENTRYPOINT ["/cirro-dash", "-i", "0.0.0.0", "-p", "6769"]
