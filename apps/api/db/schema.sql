CREATE DATABASE IF NOT EXISTS aquacycle CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE aquacycle;

CREATE TABLE user_accounts (
  userID INT AUTO_INCREMENT PRIMARY KEY,
  fullName VARCHAR(128) NOT NULL,
  email VARCHAR(128) NOT NULL UNIQUE,
  passwordHash VARCHAR(255) NOT NULL,
  userRole ENUM('Homeowner', 'Administrator') NOT NULL DEFAULT 'Homeowner',
  householdAddress VARCHAR(255) NOT NULL,
  registrationDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  isActive TINYINT(1) NOT NULL DEFAULT 1,
  lastLogin DATETIME NULL,
  notifPreferences JSON NOT NULL
);

CREATE TABLE greywater_source (
  sourceID INT AUTO_INCREMENT PRIMARY KEY,
  userID INT NOT NULL,
  sourceName VARCHAR(100) NOT NULL,
  sourceType ENUM('Sink', 'Shower', 'Laundry', 'Other') NOT NULL,
  installDate DATE NOT NULL,
  location VARCHAR(100) NULL,
  isActive TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_source_user FOREIGN KEY (userID) REFERENCES user_accounts(userID)
);

CREATE TABLE sensor_readings (
  readingID BIGINT AUTO_INCREMENT PRIMARY KEY,
  sourceID INT NOT NULL,
  readingTimestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  flowRateLPM DECIMAL(6,2) NOT NULL,
  volumeLiters DECIMAL(8,2) NOT NULL,
  turbidityNTU DECIMAL(6,2) NULL,
  phLevel DECIMAL(4,2) NULL,
  temperatureC DECIMAL(5,2) NULL,
  INDEX idx_sensor_source_time (sourceID, readingTimestamp),
  CONSTRAINT fk_reading_source FOREIGN KEY (sourceID) REFERENCES greywater_source(sourceID)
);

CREATE TABLE treatment_log (
  logID INT AUTO_INCREMENT PRIMARY KEY,
  sourceID INT NOT NULL,
  userID INT NOT NULL,
  treatmentType VARCHAR(50) NOT NULL,
  startTime DATETIME NOT NULL,
  endTime DATETIME NULL,
  volumeTreatedL DECIMAL(8,2) NOT NULL,
  resultStatus ENUM('Passed', 'Failed', 'Partial') NOT NULL,
  CONSTRAINT fk_treatment_source FOREIGN KEY (sourceID) REFERENCES greywater_source(sourceID),
  CONSTRAINT fk_treatment_user FOREIGN KEY (userID) REFERENCES user_accounts(userID)
);

CREATE TABLE reuse_recommendations (
  recommendID INT AUTO_INCREMENT PRIMARY KEY,
  userID INT NOT NULL,
  readingID BIGINT NOT NULL,
  recommendationType VARCHAR(100) NOT NULL,
  estimatedVolumeL DECIMAL(8,2) NOT NULL,
  suitabilityScore TINYINT NOT NULL CHECK (suitabilityScore BETWEEN 1 AND 5),
  generatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  wasActedOn TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_recommendation_user FOREIGN KEY (userID) REFERENCES user_accounts(userID),
  CONSTRAINT fk_recommendation_reading FOREIGN KEY (readingID) REFERENCES sensor_readings(readingID)
);
