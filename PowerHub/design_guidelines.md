# Power App Manager Design Guidelines

## Design Approach
**Reference-Based Approach**: Drawing inspiration from **Notion** and **Linear** for productivity-focused interfaces, with secondary influence from **Microsoft Power Platform** for familiarity. This approach emphasizes clean organization, efficient workflows, and professional aesthetics suitable for business application management.

## Core Design Elements

### Color Palette
**Light Mode:**
- Primary: 240 100% 50% (Professional blue)
- Background: 0 0% 98% (Clean white-gray)
- Surface: 0 0% 100% (Pure white)
- Text Primary: 220 13% 18% (Dark charcoal)
- Text Secondary: 220 9% 46% (Medium gray)
- Border: 220 13% 91% (Light gray)
- Success: 142 71% 45% (Green)
- Warning: 38 92% 50% (Orange)
- Error: 0 84% 60% (Red)

**Dark Mode:**
- Primary: 240 100% 60% (Brighter blue)
- Background: 222 84% 5% (Deep dark blue)
- Surface: 220 13% 9% (Dark gray-blue)
- Text Primary: 210 40% 98% (Near white)
- Text Secondary: 215 20% 65% (Light gray)
- Border: 217 19% 18% (Dark border)

### Typography
- **Primary Font**: Inter (Google Fonts)
- **Monospace**: JetBrains Mono (for code/technical content)
- **Hierarchy**: text-xs (12px), text-sm (14px), text-base (16px), text-lg (18px), text-xl (20px), text-2xl (24px)

### Layout System
**Spacing Units**: Tailwind units of 2, 4, 6, 8, 12, 16 for consistent rhythm
- Base padding: p-4, p-6, p-8
- Component spacing: space-y-4, gap-6
- Section margins: mb-8, mb-12

### Component Library

**Navigation:**
- Sidebar navigation with collapsible sections
- Breadcrumb navigation for deep hierarchies
- Tab navigation for app editor sections

**Data Display:**
- Card-based app grid with hover states
- List view with sortable columns
- Status badges with color coding
- Progress indicators for app building

**Forms:**
- Modern input fields with floating labels
- Drag-and-drop file uploads
- Multi-step wizard with progress tracking
- Form validation with inline error states

**Interactive Elements:**
- Primary buttons: filled blue with white text
- Secondary buttons: outlined with blue border
- Icon buttons for quick actions
- Dropdown menus with search capability

**Overlays:**
- Modal dialogs for app creation/editing
- Slide-over panels for properties/settings
- Toast notifications for feedback
- Tooltip guidance for complex features

### Visual Hierarchy
- **High Emphasis**: App names, primary actions, critical status
- **Medium Emphasis**: Descriptions, secondary actions, metadata
- **Low Emphasis**: Timestamps, helper text, optional fields

### Interaction Patterns
- Hover states reveal additional actions
- Loading states with skeleton placeholders
- Smooth transitions (duration-200)
- Contextual menus on right-click
- Keyboard shortcuts for power users

### Professional Business Aesthetic
- Clean, minimal interface reducing cognitive load
- Generous whitespace for breathing room
- Consistent iconography using Heroicons
- Subtle shadows and borders for depth
- Professional color palette building trust

### Key Interface Areas
1. **Dashboard**: Grid/list toggle, filtering, search
2. **App Builder**: Component palette, canvas, properties panel
3. **Templates**: Category-based browsing with previews
4. **Settings**: Organization, permissions, integrations

## Images
No large hero images required. Use small thumbnails and icons:
- App template previews (300x200px cards)
- Component library icons (24x24px)
- User avatars (32x32px, 40x40px)
- Empty state illustrations for new folders/projects