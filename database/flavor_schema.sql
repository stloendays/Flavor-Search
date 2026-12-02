
-- Step 1: Create database
CREATE DATABASE IF NOT EXISTS flavor_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE flavor_db;

-- Step 2: Create main flavor table
CREATE TABLE IF NOT EXISTS flavors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  type VARCHAR(50) NOT NULL UNIQUE,
  name_en VARCHAR(100),
  name_cn VARCHAR(100),
  description TEXT,
  image_url VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Step 3: Insert base flavor records
INSERT INTO flavors (type, name_en, name_cn, description, image_url)
SELECT seed.`type`, seed.`name_en`, seed.`name_cn`, seed.`description`, seed.`image_url`
FROM (
  SELECT 'loquat' AS `type`, 'Loquat' AS `name_en`, '枇杷' AS `name_cn`, 'Loquat is a species of flowering plant in the family Rosaceae, native to south-central China.' AS `description`, '/images/loquat.jpg' AS `image_url`
  UNION ALL
  SELECT 'peach', 'Peach', '水密桃', 'The peach is a deciduous tree native to the region of Northwest China.', '/images/peach.jpg'
  UNION ALL
  SELECT 'waxberry', 'Waxberry', '杨梅', 'Waxberry is a subtropical tree grown for its sweet edible fruit.', '/images/waxberry.jpg'
) AS seed
WHERE NOT EXISTS (
  SELECT 1 FROM flavors AS existing
  WHERE existing.`type` = seed.`type`
);

-- Step 4: Create SQL field definitions
CREATE TABLE IF NOT EXISTS flavor_sql_fields (
  id INT AUTO_INCREMENT PRIMARY KEY,
  flavor_type VARCHAR(50),
  field_name VARCHAR(100),
  field_type VARCHAR(100),
  description TEXT
);

-- Step 5: Insert default field structure for all flavors
INSERT INTO flavor_sql_fields (flavor_type, field_name, field_type, description)
SELECT seed.`flavor_type`, seed.`field_name`, seed.`field_type`, seed.`description`
FROM (
  SELECT 'loquat' AS `flavor_type`, 'id' AS `field_name`, 'INT' AS `field_type`, '数据库编号' AS `description`
  UNION ALL
  SELECT 'loquat', 'name', 'VARCHAR(100)', '枇杷的标准英文名：Loquat（Eriobotrya japonica）'
  UNION ALL
  SELECT 'loquat', 'category', 'VARCHAR(50)', '枇杷属于果香型（fruity）分类，具有甜果、核果与轻微花香特征'
  UNION ALL
  SELECT 'loquat', 'description', 'TEXT', '枇杷具有甜润果肉风味，带有杏仁样芳香，常被描述为融合了桃子、芒果和柑橘的复合香气。'
  UNION ALL
  SELECT 'loquat', 'created_at', 'TIMESTAMP', '该风味记录添加至数据库的时间戳'
  UNION ALL
  SELECT 'peach', 'id', 'INT', '数据库编号'
  UNION ALL
  SELECT 'peach', 'name', 'VARCHAR(100)', '水蜜桃的标准英文名：Peach（Prunus persica）'
  UNION ALL
  SELECT 'peach', 'category', 'VARCHAR(50)', '水蜜桃属于“果香型（stone fruit）”风味分类'
  UNION ALL
  SELECT 'peach', 'description', 'TEXT', '水蜜桃风味以柔和的甜香为主，包含草本气息、花香与轻微的青皮味，表现为熟成和多汁感官体验。'
  UNION ALL
  SELECT 'peach', 'created_at', 'TIMESTAMP', '该风味记录添加至数据库的时间戳'
  UNION ALL
  SELECT 'waxberry', 'id', 'INT', '数据库编号'
  UNION ALL
  SELECT 'waxberry', 'name', 'VARCHAR(100)', '杨梅的标准英文名：Waxberry（Myrica rubra）'
  UNION ALL
  SELECT 'waxberry', 'category', 'VARCHAR(50)', '杨梅属于“高酸果实型”风味分类'
  UNION ALL
  SELECT 'waxberry', 'description', 'TEXT', '杨梅风味具强烈酸甜对比，带有黑莓、发酵香和矿物感，整体感官体验厚重而刺激。'
  UNION ALL
  SELECT 'waxberry', 'created_at', 'TIMESTAMP', '该风味记录被首次收录的时间'
) AS seed
WHERE NOT EXISTS (
  SELECT 1 FROM flavor_sql_fields AS existing
  WHERE existing.`flavor_type` = seed.`flavor_type` AND existing.`field_name` = seed.`field_name`
);

-- Step 6: Flavor attribute table
CREATE TABLE IF NOT EXISTS flavor_properties (
  id INT AUTO_INCREMENT PRIMARY KEY,
  flavor_type VARCHAR(50),
  property_name VARCHAR(100),
  property_value VARCHAR(100)
);

-- Step 7: Insert flavor sensory attributes
INSERT INTO flavor_properties (flavor_type, property_name, property_value)
SELECT seed.`flavor_type`, seed.`property_name`, seed.`property_value`
FROM (
  SELECT 'loquat' AS `flavor_type`, 'Sweet' AS `property_name`, '85%' AS `property_value`
  UNION ALL
  SELECT 'loquat', 'Sour', '15%'
  UNION ALL
  SELECT 'loquat', 'Aroma', 'Medium'
  UNION ALL
  SELECT 'loquat', 'Texture', 'Soft'
  UNION ALL
  SELECT 'peach', 'Sweet', '90%'
  UNION ALL
  SELECT 'peach', 'Sour', '10%'
  UNION ALL
  SELECT 'peach', 'Aroma', 'Strong'
  UNION ALL
  SELECT 'peach', 'Texture', 'Juicy'
  UNION ALL
  SELECT 'waxberry', 'Sweet', '70%'
  UNION ALL
  SELECT 'waxberry', 'Sour', '30%'
  UNION ALL
  SELECT 'waxberry', 'Aroma', 'Medium'
  UNION ALL
  SELECT 'waxberry', 'Texture', 'Firm'
) AS seed
WHERE NOT EXISTS (
  SELECT 1 FROM flavor_properties AS existing
  WHERE existing.`flavor_type` = seed.`flavor_type` AND existing.`property_name` = seed.`property_name`
);
