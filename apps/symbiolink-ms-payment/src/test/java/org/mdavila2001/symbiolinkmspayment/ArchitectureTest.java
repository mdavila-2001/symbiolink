package org.mdavila2001.symbiolinkmspayment;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

@AnalyzeClasses(
        packages = "org.mdavila2001.symbiolinkmspayment",
        importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

    private static final String DOMAIN_PACKAGE = "..domain..";
    private static final String APPLICATION_PACKAGE = "..application..";
    private static final String INFRASTRUCTURE_PACKAGE = "..infrastructure..";
    private static final String PRESENTATION_PACKAGE = "..presentation..";
    private static final String SPRING_PACKAGES = "org.springframework..";
    private static final String JPA_PACKAGES = "jakarta.persistence..";

    @ArchTest
    static final ArchRule DOMAIN_MUST_NOT_DEPEND_ON_FRAMEWORKS_OR_OUTER_LAYERS =
            noClasses()
                    .that()
                    .resideInAPackage(DOMAIN_PACKAGE)
                    .should()
                    .dependOnClassesThat()
                    .resideInAnyPackage(
                            SPRING_PACKAGES,
                            JPA_PACKAGES,
                            APPLICATION_PACKAGE,
                            INFRASTRUCTURE_PACKAGE,
                            PRESENTATION_PACKAGE)
                    .allowEmptyShould(true);

    @ArchTest
    static final ArchRule APPLICATION_MUST_NOT_DEPEND_ON_INFRASTRUCTURE_OR_PRESENTATION =
            noClasses()
                    .that()
                    .resideInAPackage(APPLICATION_PACKAGE)
                    .should()
                    .dependOnClassesThat()
                    .resideInAnyPackage(INFRASTRUCTURE_PACKAGE, PRESENTATION_PACKAGE)
                    .allowEmptyShould(true);
}

