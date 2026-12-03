# Projects

## E-Commerce Platform

A full-stack e-commerce platform that Eklim built end to end, covering the design system, authentication, caching and payment infrastructure.

- Stack: React, Vite, Node.js, Express, MongoDB, Redis, Cloudinary, Bakong KHQR.
- Features: JWT authentication, Redis caching, Cloudinary image uploads, and Bakong KHQR payment integration (Cambodia's national QR payment system) with live order-status polling.
- Status: live.
- Code: github.com/EklimSek/e-commerce-project

## Smart Clinic Management System

A full-stack clinic management system built with Spring Boot, supporting Admin, Doctor and Patient roles for appointment scheduling and prescription management.

- Stack: Java, Spring Boot, MySQL, MongoDB, JWT, Thymeleaf, Docker.
- Architecture: a deliberate dual-database design, using MySQL for relational data such as users and appointments, and MongoDB for flexible prescription records.
- Status: in progress.
- Code: github.com/EklimSek/java-database-capstone

## Personal Portfolio (React + Vite)

Eklim's earlier personal portfolio, built with React 19 and Vite and a custom design system rather than a template.

- Split-screen layout with a sticky profile card and scrolling content.
- Floating pill navigation that tracks the scroll position using IntersectionObserver.
- A profile photo with a subtle 3D tilt that follows the cursor, done in pure CSS and a mousemove listener with no 3D libraries.
- Project cards with a pulsing Live / In Progress status indicator.
- A working contact form using Formspree, with a honeypot field for basic spam protection.
- Fully responsive, and animations turn off for users who prefer reduced motion.
- Stack: React, Vite, plain CSS with design tokens, lucide-react and react-icons, Formspree, deployed on Vercel.
- Code: github.com/EklimSek/eklimsek-portfolio
