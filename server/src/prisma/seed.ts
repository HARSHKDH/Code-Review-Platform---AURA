import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding resume templates...');

  const templates = [
    {
      id: 'minimal',
      name: 'Minimal',
      description: 'Clean single-column layout with elegant typography',
      previewUrl: '/templates/minimal-preview.png',
      htmlTemplate: `<!DOCTYPE html><html><head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Georgia', serif; margin: 0; padding: 40px 50px; color: #1a1a1a; font-size: 13px; line-height: 1.6; }
          h1 { font-size: 28px; font-weight: 700; letter-spacing: -0.5px; margin: 0 0 4px; }
          .subtitle { font-size: 14px; color: #555; margin: 0 0 16px; }
          .contact { display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 12px; color: #666; margin-bottom: 32px; padding-bottom: 16px; border-bottom: 1px solid #e5e5e5; }
          h2 { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #888; margin: 24px 0 8px; }
          .entry { margin-bottom: 16px; }
          .entry-header { display: flex; justify-content: space-between; }
          .company { font-weight: 600; font-size: 13px; }
          .date { color: #888; font-size: 12px; }
          .role { font-style: italic; color: #555; margin: 2px 0 6px; font-size: 12px; }
          ul { margin: 4px 0; padding-left: 16px; }
          li { margin-bottom: 2px; }
          .skills-grid { display: flex; flex-direction: column; gap: 6px; }
          .skill-category { font-weight: 600; font-size: 12px; }
        </style>
      </head><body>
        <div id="resume-root"></div>
        <script>
          var data = __RESUME_DATA__;
          var r = document.getElementById('resume-root');
          var p = data.personalInfo || {};
          r.innerHTML = '<h1>' + (p.name || '') + '</h1>' +
            (p.summary ? '<p>' + p.summary + '</p>' : '') +
            '<div class="contact">' +
            (p.email ? '<span>' + p.email + '</span>' : '') +
            (p.phone ? '<span>' + p.phone + '</span>' : '') +
            (p.location ? '<span>' + p.location + '</span>' : '') +
            (p.linkedin ? '<span>' + p.linkedin + '</span>' : '') +
            '</div>';
        </script>
      </body></html>`,
      isActive: true,
    },
    {
      id: 'modern',
      name: 'Modern',
      description: 'Two-column layout with violet accent sidebar',
      previewUrl: '/templates/modern-preview.png',
      htmlTemplate: `<!DOCTYPE html><html><head>
        <meta charset="UTF-8">
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: 'Inter', Arial, sans-serif; display: flex; min-height: 100vh; font-size: 12px; }
          .sidebar { width: 220px; background: #5b21b6; color: white; padding: 32px 20px; flex-shrink: 0; }
          .main { flex: 1; padding: 32px 28px; }
          .name { font-size: 22px; font-weight: 800; margin-bottom: 4px; }
          .title { font-size: 12px; opacity: 0.8; margin-bottom: 20px; }
          .sidebar h2 { font-size: 9px; text-transform: uppercase; letter-spacing: 2px; opacity: 0.7; margin: 20px 0 8px; }
          .sidebar .item { margin-bottom: 4px; opacity: 0.9; }
          .main h2 { font-size: 14px; font-weight: 700; color: #5b21b6; border-bottom: 2px solid #ede9fe; padding-bottom: 4px; margin-bottom: 12px; }
          .entry { margin-bottom: 14px; }
          .entry-top { display: flex; justify-content: space-between; }
          .entry-company { font-weight: 600; }
          .entry-date { color: #888; font-size: 11px; }
          .entry-role { color: #666; font-size: 11px; margin: 2px 0 4px; }
          ul { padding-left: 14px; }
          li { margin-bottom: 2px; }
        </style>
      </head><body>
        <div class="sidebar" id="sidebar-root"></div>
        <div class="main" id="main-root"></div>
        <script>var data = __RESUME_DATA__;</script>
      </body></html>`,
      isActive: true,
    },
    {
      id: 'classic',
      name: 'Classic',
      description: 'Traditional professional format, ATS-optimized',
      previewUrl: '/templates/classic-preview.png',
      htmlTemplate: `<!DOCTYPE html><html><head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Times New Roman', serif; margin: 0; padding: 36px 48px; color: #000; font-size: 12pt; }
          h1 { text-align: center; font-size: 18pt; text-transform: uppercase; letter-spacing: 2px; }
          .contact { text-align: center; font-size: 10pt; color: #333; margin: 4px 0 20px; }
          hr { border: none; border-top: 1.5px solid #000; margin: 12px 0; }
          h2 { font-size: 11pt; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; margin: 12px 0 6px; }
          .entry { margin-bottom: 10px; }
          .entry-header { display: flex; justify-content: space-between; }
          .entry-company { font-weight: bold; }
          .entry-role { font-style: italic; }
          ul { margin: 4px 0; padding-left: 18px; }
          li { margin-bottom: 1px; font-size: 11pt; }
        </style>
      </head><body>
        <div id="resume-root"></div>
        <script>var data = __RESUME_DATA__;</script>
      </body></html>`,
      isActive: true,
    },
    {
      id: 'creative',
      name: 'Creative',
      description: 'Bold header with warm accents — stand out from the crowd',
      previewUrl: '/templates/creative-preview.png',
      htmlTemplate: `<!DOCTYPE html><html><head>
        <meta charset="UTF-8">
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #1a1a1a; }
          .header { background: linear-gradient(135deg, #1e1b4b, #4c1d95); color: white; padding: 36px 48px; }
          .header h1 { font-size: 32px; font-weight: 800; letter-spacing: -1px; }
          .header .tagline { color: #c4b5fd; margin-top: 4px; font-size: 13px; }
          .header .contact { display: flex; gap: 16px; margin-top: 16px; font-size: 11px; color: #e9d5ff; }
          .body { padding: 32px 48px; display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
          .full { grid-column: 1 / -1; }
          h2 { font-size: 13px; font-weight: 700; color: #5b21b6; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 12px; }
          .entry { margin-bottom: 14px; }
          .entry-company { font-weight: 700; font-size: 13px; }
          .entry-meta { display: flex; justify-content: space-between; color: #888; font-size: 11px; margin: 2px 0 4px; }
          .tag { display: inline-block; background: #ede9fe; color: #5b21b6; border-radius: 4px; padding: 1px 6px; font-size: 10px; margin: 2px; }
          ul { padding-left: 14px; }
          li { margin-bottom: 2px; }
        </style>
      </head><body>
        <div class="header" id="header-root"></div>
        <div class="body" id="body-root"></div>
        <script>var data = __RESUME_DATA__;</script>
      </body></html>`,
      isActive: true,
    },
  ];

  for (const template of templates) {
    await prisma.resumeTemplate.upsert({
      where: { id: template.id },
      update: template,
      create: template,
    });
    console.log(`  ✓ Template: ${template.name}`);
  }

  console.log('\n✅ Seeding complete!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
