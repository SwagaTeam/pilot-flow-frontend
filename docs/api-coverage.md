# API и действия интерфейса

Все 47 операций проверяются через `npm run smoke:api` на локальном JWT/PostgreSQL. Для публикации проверяется отказ при неверной формуле без изменения действующих правил. Для добавления сущности вместо `:id` используется `new`. Создание, сохранение и подтверждённое удаление находятся на соответствующей странице редактора.

| Операция | Метод и путь | Маршрут интерфейса | Действие |
| --- | --- | --- | --- |
| getMe | GET /me | /connection | Текущий оператор |
| getActiveScoringRules | GET /admin/scoring-rules | /admin/scoring | Загрузить действующие формулы |
| publishScoringRules | PUT /admin/scoring-rules | /admin/scoring | Опубликовать формулы с проверкой версии |
| getRules | GET /rules/{ruleId} | /rules | Фиксированная версия правил |
| createAnalysis | POST /analyses | /connection | Создать анализ и первую версию |
| listAnalyses | GET /analyses | /connection | Мои анализы |
| getAnalysis | GET /analyses/{analysisId} | /connection | Анализ с последней версией |
| listVersions | GET /analyses/{analysisId}/versions | /connection | Версии анализа |
| getVersion | GET /analyses/{analysisId}/versions/{versionId} | /connection | Получить версию |
| replaceVersionData | PUT /analyses/{analysisId}/versions/{versionId} | /preparation | Сохранить сведения предприятия |
| forkVersion | POST /analyses/{analysisId}/versions/{versionId}/fork | /documents | Создать новый черновик из фиксированной версии |
| listProducts | GET /analyses/{analysisId}/versions/{versionId}/products | /products | Список: products |
| createProduct | POST /analyses/{analysisId}/versions/{versionId}/products | /products/:id | Создать: Product |
| getProduct | GET /analyses/{analysisId}/versions/{versionId}/products/{productId} | /products/:id | Получить: Product |
| replaceProduct | PUT /analyses/{analysisId}/versions/{versionId}/products/{productId} | /products/:id | Заменить поля: Product |
| deleteProduct | DELETE /analyses/{analysisId}/versions/{versionId}/products/{productId} | /products/:id | Удалить: Product |
| listOperations | GET /analyses/{analysisId}/versions/{versionId}/operations | /operations | Список: operations |
| createOperation | POST /analyses/{analysisId}/versions/{versionId}/operations | /operations/:id | Создать: Operation |
| getOperation | GET /analyses/{analysisId}/versions/{versionId}/operations/{operationId} | /operations/:id | Получить: Operation |
| replaceOperation | PUT /analyses/{analysisId}/versions/{versionId}/operations/{operationId} | /operations/:id | Заменить поля: Operation |
| deleteOperation | DELETE /analyses/{analysisId}/versions/{versionId}/operations/{operationId} | /operations/:id | Удалить: Operation |
| listFamilies | GET /analyses/{analysisId}/versions/{versionId}/families | /families | Список: families |
| createFamily | POST /analyses/{analysisId}/versions/{versionId}/families | /families/:id | Создать: Family |
| getFamily | GET /analyses/{analysisId}/versions/{versionId}/families/{familyId} | /families/:id | Получить: Family |
| replaceFamily | PUT /analyses/{analysisId}/versions/{versionId}/families/{familyId} | /families/:id | Заменить поля: Family |
| deleteFamily | DELETE /analyses/{analysisId}/versions/{versionId}/families/{familyId} | /families/:id | Удалить: Family |
| getProductRoute | GET /analyses/{analysisId}/versions/{versionId}/products/{productId}/route | /routes/:id | Маршрут продукции |
| replaceProductRoute | PUT /analyses/{analysisId}/versions/{versionId}/products/{productId}/route | /routes/:id | Атомарно заменить маршрут |
| suggestFamilies | GET /analyses/{analysisId}/versions/{versionId}/family-suggestions | /families | Предложить семейства без записи |
| assignProducts | PUT /analyses/{analysisId}/versions/{versionId}/assignments | /assignments/:id | Перенести продукцию между семействами |
| getFamilyMetrics | GET /analyses/{analysisId}/versions/{versionId}/families/{familyId}/metrics | /metrics/:id | Показатели потока |
| replaceFamilyMetrics | PUT /analyses/{analysisId}/versions/{versionId}/families/{familyId}/metrics | /metrics/:id | Сохранить показатели потока |
| evaluateVersion | GET /analyses/{analysisId}/versions/{versionId}/evaluation | /comparison | Допуск и рейтинг всех потоков |
| getProtocol | GET /analyses/{analysisId}/versions/{versionId}/protocol | /protocol | Реквизиты протокола |
| replaceProtocol | PUT /analyses/{analysisId}/versions/{versionId}/protocol | /protocol | Сохранить реквизиты |
| getSelection | GET /analyses/{analysisId}/versions/{versionId}/selection | /selection | Выбор в черновике |
| replaceSelection | PUT /analyses/{analysisId}/versions/{versionId}/selection | /selection | Сохранить проект выбора |
| validateVersion | GET /analyses/{analysisId}/versions/{versionId}/validation | /validation | Готовность выбора и полного документа |
| previewProtocol | GET /analyses/{analysisId}/versions/{versionId}/protocol-preview | /documents | Данные проекта протокола и приложений |
| finalizeDecision | POST /analyses/{analysisId}/versions/{versionId}/finalize | /documents | Зафиксировать решение руководителя |
| listDecisions | GET /analyses/{analysisId}/decisions | /documents | Зафиксированные решения |
| getDecision | GET /analyses/{analysisId}/decisions/{decisionId} | /documents | Неизменяемый снимок решения |
| exportDraft | GET /analyses/{analysisId}/versions/{versionId}/export | /documents | Скачать комплект PDF |
| exportDecision | GET /analyses/{analysisId}/decisions/{decisionId}/export | /documents | Скачать комплект PDF |
| getFamilyMatrix | GET /analyses/{analysisId}/versions/{versionId}/family-matrix | /matrix/families | Расчётные поля матрицы продукции и семейств |
| getAssignmentOptions | GET /analyses/{analysisId}/versions/{versionId}/products/{productId}/assignment-options | /assignments/:id | Совместимые семейства и причины несовместимости |
| getDirectSelectionOptions | GET /analyses/{analysisId}/versions/{versionId}/direct-selection-options | /selection | Проверить основания прямого выбора |
