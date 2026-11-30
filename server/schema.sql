CREATE DATABASE IF NOT EXISTS `auctionx`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `auctionx`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `token` VARCHAR(128) NOT NULL,
  `user_id` VARCHAR(64) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`token`),
  KEY `idx_sessions_user_id` (`user_id`),
  CONSTRAINT `fk_sessions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `auctions` (
  `id` BIGINT NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT NULL,
  `category` VARCHAR(100) NOT NULL,
  `price` DECIMAL(12, 2) NOT NULL,
  `bidders` INT NOT NULL DEFAULT 0,
  `image` LONGTEXT NOT NULL,
  `start_time` BIGINT NULL,
  `end_time` BIGINT NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'Live',
  `increment_amount` DECIMAL(12, 2) NOT NULL DEFAULT 50.00,
  `seller_id` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_auctions_category` (`category`),
  KEY `idx_auctions_end_time` (`end_time`),
  CONSTRAINT `fk_auctions_seller`
    FOREIGN KEY (`seller_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bids` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `auction_id` BIGINT NOT NULL,
  `user_id` VARCHAR(64) NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `bidder_label` VARCHAR(100) NOT NULL,
  `created_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_bids_auction_amount` (`auction_id`, `amount` DESC, `id` DESC),
  CONSTRAINT `fk_bids_auction`
    FOREIGN KEY (`auction_id`) REFERENCES `auctions` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_bids_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `watchlists` (
  `user_id` VARCHAR(64) NOT NULL,
  `auction_id` BIGINT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `auction_id`),
  CONSTRAINT `fk_watchlists_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_watchlists_auction`
    FOREIGN KEY (`auction_id`) REFERENCES `auctions` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
