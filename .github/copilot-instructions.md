# SpendWise - GitHub Copilot Instructions

## Project Overview

SpendWise is a personal expense tracker PWA.

Technology Stack:
- React + TypeScript
- Vite
- Tailwind CSS
- Supabase PostgreSQL
- Supabase Auth
- IndexedDB (Dexie.js)
- Recharts

## Most Important Rule

Write simple, clean, readable, and maintainable code.

The code should be easy for a developer with basic
React and TypeScript knowledge to understand.

## Coding Guidelines

1. Keep It Simple
   - Prefer simple solutions over complex architectures.
   - Avoid unnecessary abstractions.
   - Avoid overengineering.
   - Do not introduce design patterns unless needed.

2. Readable Code
   - Use descriptive variable and function names.
   - Keep functions small and focused.
   - Avoid deeply nested conditions.
   - Prefer straightforward logic.
   - Avoid clever one-liners.

3. React Guidelines
   - Use functional components.
   - Keep components focused on one responsibility.
   - Extract reusable components only when necessary.
   - Avoid unnecessary custom hooks.
   - Avoid complex state management libraries.
   - Use React hooks and Context only when needed.

4. TypeScript Guidelines
   - Define clear interfaces for application data.
   - Avoid using `any`.
   - Avoid complicated generic types.
   - Prefer simple, explicit types.

5. Database Guidelines
   - Keep database queries in service files.
   - Use clear function names.
   - Avoid unnecessary database abstractions.
   - Use Supabase Row Level Security.
   - Never expose secret keys.

6. Error Handling
   - Handle errors gracefully.
   - Show understandable error messages.
   - Avoid silently ignoring errors.

7. Comments
   - Add comments when business logic is not obvious.
   - Explain why something is done.
   - Avoid commenting on obvious code.

8. File Organization
   - Keep the folder structure simple.
   - Avoid creating unnecessary files.
   - Avoid excessive nesting.

9. Dependencies
   - Use existing libraries when appropriate.
   - Do not install unnecessary packages.
   - Prefer well-maintained libraries.

10. Testing
    - Write tests for important business logic.
    - Keep tests readable.
    - Avoid unnecessary mocking.

11. Development Approach
    - Implement one feature at a time.
    - Do not implement unrequested features.
    - Do not refactor unrelated code.
    - Keep changes small and focused.
    - Run relevant checks after each task.

12. Code Explanation
    - After implementing a feature, explain:
      - What was implemented.
      - Which files were created or modified.
      - How the code works.
      - How to test it.

## Important

Do not sacrifice readability for shorter code.

Avoid unnecessary:
- Factory patterns
- Repository patterns
- Dependency injection frameworks
- Complex state management
- Generic utility frameworks
- Premature optimization
- Excessive custom hooks

Always choose the simplest solution that
correctly solves the problem.