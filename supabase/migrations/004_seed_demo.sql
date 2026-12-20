-- CampusDrive Migration 004: Idempotent Seed Data for ABES Clubs & Departments
-- Safe to re-run; only creates organizations if slugs do not exist.

insert into public.organizations (name, slug, org_type, description, status, storage_quota_bytes)
values
  (
    'CSE Department',
    'cse-department',
    'department',
    'Department of Computer Science & Engineering — syllabus archives, lab manuals, and project repositories.',
    'active',
    2147483648 -- 2 GB
  ),
  (
    'ABES ACM Student Chapter',
    'abes-acm-chapter',
    'club',
    'Official ACM student chapter — contest problem sets, workshop slides, and event media.',
    'active',
    1073741824 -- 1 GB
  ),
  (
    'ABES Robotics & IoT Club',
    'abes-robotics-club',
    'club',
    'Hardware schematics, CAD models, firmware binaries, and competition documentation.',
    'active',
    524288000 -- 500 MB
  ),
  (
    'Training & Placement Cell',
    'training-placement-cell',
    'department',
    'Placement brochures, company preparation kits, and internship notices.',
    'active',
    1073741824 -- 1 GB
  )
on conflict (slug) do nothing;
