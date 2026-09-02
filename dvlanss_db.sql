-- Database: `dvlanss_db`

CREATE TABLE IF NOT EXISTS Admin (
  id VARCHAR(36) PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS `Department` (
  `id` varchar(191) NOT NULL,
  `name` varchar(150) NOT NULL,
  `code` varchar(50) DEFAULT NULL,
  `createdAt` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS `Station` (
  `id` varchar(191) NOT NULL,
  `name` varchar(150) NOT NULL,
  `code` varchar(50) DEFAULT NULL,
  `createdAt` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS `Employee` (
  `staffId` varchar(50) NOT NULL,
  `name` varchar(150) NOT NULL,
  `email` varchar(150) NOT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `gender` varchar(50) DEFAULT NULL,
  `departmentName` varchar(100) NOT NULL,
  `stationName` varchar(150) DEFAULT NULL,
  `avatar` varchar(10) DEFAULT NULL,
  `qrToken` varchar(191) DEFAULT NULL,
  `dateAdded` timestamp DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`staffId`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `phone` (`phone`),
  UNIQUE KEY `qrToken` (`qrToken`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS `AttendanceLog` (
  `id` varchar(191) NOT NULL,
  `staffId` varchar(50) NOT NULL,
  `date` date NOT NULL,
  `checkIn` varchar(20) NOT NULL,
  `checkOut` varchar(20) DEFAULT NULL,
  `status` varchar(50) NOT NULL,
  `ipAddress` varchar(100) DEFAULT NULL,
  `device` varchar(255) DEFAULT NULL,
  `createdAt` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `staffId` (`staffId`),
  CONSTRAINT `fk_employee_attendance` FOREIGN KEY (`staffId`) REFERENCES `Employee` (`staffId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS `Setting` (
  `id` varchar(191) NOT NULL,
  `key` varchar(150) NOT NULL,
  `value` longtext NOT NULL,
  `category` varchar(50) DEFAULT 'general',
  `updatedAt` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `key` (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS `AuditLog` (
  `id` varchar(191) NOT NULL,
  `action` varchar(150) NOT NULL,
  `actor` varchar(150) NOT NULL,
  `target` varchar(150) DEFAULT NULL,
  `type` varchar(50) DEFAULT 'Data',
  `level` varchar(50) DEFAULT 'Info',
  `status` varchar(50) DEFAULT 'Success',
  `device` varchar(255) DEFAULT NULL,
  `details` longtext DEFAULT NULL,
  `timestamp` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


INSERT IGNORE INTO `Setting` (`id`, `key`, `value`, `category`) VALUES 
('s1', 'org_working_days', '["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]', 'organisation'),
('s2', 'org_holidays', '[]', 'organisation'),
('s5', 'attendance_work_start', '"08:00"', 'attendance'),
('s6', 'attendance_work_end', '"17:00"', 'attendance'),
('s7', 'attendance_cutoff', '"08:15"', 'attendance'),
('s9', 'attendance_weekends', 'false', 'attendance'),
('s10', 'attendance_auto_checkout', 'true', 'attendance'),
('s11', 'security_session_hours', '"2"', 'security'),
('s12', 'security_audit_log', 'true', 'security'),
('s13', 'qr_auto_regenerate', 'false', 'security'),
('s14', 'network_base_url', '""', 'security'),
('s15', 'data_retention_days', '"365"', 'data'),
('s16', 'data_export_format', '"csv"', 'data');
