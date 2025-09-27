# Power App Gallery Manager

## Overview

This is a Power App Gallery Manager - a web application designed for managing and organizing Microsoft Power Platform applications. The system provides a centralized interface for viewing, filtering, and managing power apps with features like status tracking, data source monitoring, and environment management. The application draws design inspiration from Notion and Linear for a productivity-focused interface while maintaining familiarity with Microsoft Power Platform conventions.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with **React** and **TypeScript**, utilizing a modern component-based architecture:

- **Build System**: Vite for fast development and optimized production builds
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state management and caching
- **UI Framework**: Tailwind CSS with shadcn/ui component library using Radix UI primitives
- **Component Structure**: Modular component architecture with shared UI components, page components, and utility hooks

The application follows a single-page application (SPA) pattern with a gallery-style interface for displaying power apps in both grid and list views. Key features include real-time search, filtering by multiple criteria, and detailed modal views for app management.

### Backend Architecture
The backend uses **Express.js** with TypeScript in an ESM environment:

- **API Structure**: RESTful API design with routes prefixed under `/api`
- **Storage Interface**: Abstracted storage layer with both in-memory implementation for development and extensible interface for database integration
- **Development Setup**: Hot-reload enabled development server with Vite integration for seamless full-stack development

### Data Storage Solutions
The application is architected with **Drizzle ORM** for database operations:

- **Database**: PostgreSQL configured through Neon Database serverless connection
- **Schema Management**: Type-safe schema definitions with automatic TypeScript type generation
- **Migration System**: Drizzle Kit for schema migrations and database synchronization
- **Data Models**: Core entities include Users and PowerApps with comprehensive metadata tracking (environments, PII status, licensing, data sources)

### Design System
The application implements a comprehensive design system:

- **Color Palette**: Professional blue primary with neutral backgrounds, supporting both light and dark themes
- **Typography**: Inter font family with structured hierarchy and JetBrains Mono for code elements
- **Component Library**: Extensive shadcn/ui component set with custom styling and consistent spacing patterns
- **Theme Support**: Built-in dark/light mode toggle with system preference detection

### Authentication and Authorization
Currently implements a basic user system with plans for expansion:

- **User Model**: Username/password authentication structure
- **Session Management**: Express session configuration with PostgreSQL session store
- **Future Extensibility**: Architecture supports expansion to role-based access control and integration with enterprise authentication systems

## External Dependencies

### Core Framework Dependencies
- **@tanstack/react-query**: Advanced server state management with caching, background updates, and optimistic updates
- **drizzle-orm**: Type-safe database ORM with PostgreSQL support
- **@neondatabase/serverless**: Serverless PostgreSQL database connection for cloud deployment

### UI and Design Dependencies
- **@radix-ui/react-***: Comprehensive set of accessible, unstyled UI primitives (accordion, dialog, dropdown-menu, etc.)
- **tailwindcss**: Utility-first CSS framework for responsive design
- **class-variance-authority**: Type-safe variant management for component styling
- **lucide-react**: Modern icon library with consistent styling

### Development and Build Tools
- **vite**: Fast build tool and development server
- **typescript**: Type safety and enhanced developer experience
- **esbuild**: Fast JavaScript bundler for production builds
- **@replit/vite-plugin-runtime-error-modal**: Development error handling integration

### Form and Validation
- **react-hook-form**: Performant form library with minimal re-renders
- **@hookform/resolvers**: Form validation resolvers
- **zod**: Runtime type validation and schema validation
- **drizzle-zod**: Integration between Drizzle schemas and Zod validation

### Utility Libraries
- **date-fns**: Modern date utility library for date formatting and manipulation
- **clsx**: Conditional className utility
- **wouter**: Lightweight routing library for React
- **nanoid**: Unique ID generation for client-side operations